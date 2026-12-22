import { PluginExecutionError, PluginTransportError } from "@openzeppelin/relayer-plugin-channels";
import {
  Address,
  Asset,
  Contract,
  Keypair,
  nativeToScVal,
  Operation,
  type xdr,
} from "@stellar/stellar-sdk";
import { MemoryStorage, SmartAccountKit } from "smart-account-kit";
import { describe, expect, it, vi } from "vitest";
import { CONFIG } from "@/lib/config";
import { ACCOUNT_DEPLOYER, checkSubmission, createLimiter, RelayRejected, submit } from "./relay";

const ELSEWHERE = Asset.native().contractId(CONFIG.networkPassphrase);
const ACCOUNT = new Address(ELSEWHERE).toScVal();
const PERSON = new Address(Keypair.random().publicKey()).toScVal();
const ONE = nativeToScVal(1n, { type: "i128" });

function call(contract: string, name: string, ...args: xdr.ScVal[]) {
  return funcOf(new Contract(contract).call(name, ...args));
}

function funcOf(operation: xdr.Operation): string {
  const body = operation.body;
  if (body.type !== "invokeHostFunction") throw new Error("unexpected operation");
  return body.invokeHostFunctionOp.hostFunction.toXdr("base64");
}

function createAccount(wasmHash: string, deployer = ACCOUNT_DEPLOYER) {
  return funcOf(
    Operation.createCustomContract({
      address: new Address(deployer),
      wasmHash: Buffer.from(wasmHash, "hex"),
      salt: Buffer.alloc(32, 1),
      constructorArgs: [nativeToScVal(1, { type: "u32" })],
    }),
  );
}

function rejection(body: unknown): RelayRejected {
  try {
    checkSubmission(body);
  } catch (error) {
    expect(error).toBeInstanceOf(RelayRejected);
    return error as RelayRejected;
  }
  throw new Error("was accepted");
}

describe("checkSubmission", () => {
  const ours = [
    "create_event", "reserve", "cancel_reservation", "set_door_key",
    "check_in", "cancel_event", "refund", "settle",
  ];

  it.each(ours)("accepts %s on both instances", (name) => {
    for (const contract of Object.values(CONFIG.showup)) {
      const func = call(contract, name);
      expect(checkSubmission({ func, auth: [] })).toMatchObject({ func, auth: [] });
    }
  });

  it("accepts a USDC transfer out of a ShowUp account", () => {
    const func = call(CONFIG.usdc.contract, "transfer", ACCOUNT, PERSON, ONE);
    expect(checkSubmission({ func, auth: [] }).group).toBe("general");
  });

  it("puts door work in its own group", () => {
    const group = (name: string) =>
      checkSubmission({ func: call(CONFIG.showup.live, name), auth: [] }).group;
    expect(["check_in", "refund", "reserve", "create_event"].map(group)).toEqual([
      "door", "door", "general", "general",
    ]);
  });

  it.each([
    ["our function on another contract", call(ELSEWHERE, "reserve")],
    ["a USDC transfer from a G account", call(CONFIG.usdc.contract, "transfer", PERSON, ACCOUNT, ONE)],
    ["another USDC function", call(CONFIG.usdc.contract, "approve", ACCOUNT, PERSON, ONE, nativeToScVal(1, { type: "u32" }))],
    ["a USDC transfer with no arguments", call(CONFIG.usdc.contract, "transfer")],
    ["an unknown function", call(CONFIG.showup.live, "withdraw")],
    ["the faucet on ShowUp", call(CONFIG.showup.live, "faucet")],
    ["account creation with other code", createAccount("ab".repeat(32))],
    [
      "account creation by another deployer",
      createAccount(CONFIG.accountWasmHash, Keypair.random().publicKey()),
    ],
  ])("refuses %s", (_, func) => {
    expect(rejection({ func, auth: [] }).status).toBe(403);
  });

  it("accepts account creation with the approved code", () => {
    const func = createAccount(CONFIG.accountWasmHash);
    expect(checkSubmission({ func, auth: ["AAAA"] }).group).toBe("general");
  });

  it("agrees with the passkey SDK about who deploys accounts", () => {
    const kit = new SmartAccountKit({
      rpcUrl: CONFIG.rpcUrl,
      networkPassphrase: CONFIG.networkPassphrase,
      accountWasmHash: CONFIG.accountWasmHash,
      webauthnVerifierAddress: CONFIG.webauthnVerifier,
      storage: new MemoryStorage(),
    });
    expect(ACCOUNT_DEPLOYER).toBe(kit.deployerPublicKey);
  });

  it.each([
    ["nothing", undefined],
    ["a string", "hi"],
    ["no auth", { func: call(CONFIG.showup.live, "reserve") }],
    ["auth that isn't text", { func: call(CONFIG.showup.live, "reserve"), auth: [1] }],
    ["broken XDR", { func: "!!!", auth: [] }],
    ["nine auth entries", { func: call(CONFIG.showup.live, "reserve"), auth: Array(9).fill("AAAA") }],
  ])("calls %s a bad request", (_, body) => {
    expect(rejection(body).status).toBe(400);
  });
});

describe("createLimiter", () => {
  it("counts per key and starts over each minute", () => {
    let now = 0;
    const allow = createLimiter(60, () => now);
    const burst = (key: string, n: number) => Array.from({ length: n }, () => allow(key));
    expect(burst("venue", 60).every(Boolean)).toBe(true);
    expect(allow("venue")).toBe(false);
    expect(allow("someone else")).toBe(true);
    now = 60_000;
    expect(allow("venue")).toBe(true);
  });
});

describe("submit", () => {
  const ok = { transactionId: "t", hash: "h", status: "confirmed" };
  const failure = (code: string) => new PluginExecutionError("no", { code });

  it("sends once when it works", async () => {
    const send = vi.fn().mockResolvedValue(ok);
    expect(await submit("f", ["a"], send)).toEqual(ok);
    expect(send).toHaveBeenCalledExactlyOnceWith({ func: "f", auth: ["a"] });
  });

  it("sends the same signature again after an on-chain failure", async () => {
    const send = vi.fn().mockRejectedValueOnce(failure("ONCHAIN_FAILED")).mockResolvedValue(ok);
    expect(await submit("f", ["a"], send)).toEqual(ok);
    expect(send.mock.calls).toEqual([[{ func: "f", auth: ["a"] }], [{ func: "f", auth: ["a"] }]]);
  });

  it("outlasts three others who need the same event number", async () => {
    const send = vi.fn().mockResolvedValue(ok);
    for (let i = 0; i < 3; i++) send.mockRejectedValueOnce(failure("ONCHAIN_FAILED"));
    expect(await submit("f", ["a"], send)).toEqual(ok);
  });

  it("gives up after a fourth on-chain failure", async () => {
    const send = vi.fn().mockRejectedValue(failure("ONCHAIN_FAILED"));
    await expect(submit("f", [], send)).rejects.toThrow();
    expect(send).toHaveBeenCalledTimes(4);
  });

  it.each(["FEE_LIMIT_EXCEEDED", "POOL_CAPACITY", "FEE_SERVICE_UNAVAILABLE"])(
    "pays by itself when the fee service refuses with %s",
    async (code) => {
      const send = vi.fn().mockRejectedValue(failure(code));
      const backup = vi.fn().mockRejectedValueOnce(failure("ONCHAIN_FAILED")).mockResolvedValue(ok);
      expect(await submit("f", ["a"], send, backup)).toEqual(ok);
      expect(send).toHaveBeenCalledTimes(1);
      expect(backup).toHaveBeenCalledTimes(2);
    },
  );

  it.each([
    // As the service answered a wrong key on 18 December 2026: no code at all.
    ["turns our key down", new PluginExecutionError("Unauthorized")],
    ["can't be found", new PluginTransportError("Network error", undefined, { code: "ENOTFOUND" })],
    ["refuses the connection", new PluginTransportError("Network error", undefined, { code: "ECONNREFUSED" })],
  ])("pays by itself when the fee service %s", async (_, error) => {
    const backup = vi.fn().mockResolvedValue(ok);
    expect(await submit("f", ["a"], vi.fn().mockRejectedValue(error), backup)).toEqual(ok);
  });

  it("doesn't use the backup for anything that may have been sent", async () => {
    const backup = vi.fn();
    for (const code of ["ECONNABORTED", "ECONNRESET", "ETIMEDOUT"]) {
      const cut = new PluginTransportError("Network error", undefined, { code });
      await expect(submit("f", [], vi.fn().mockRejectedValue(cut), backup)).rejects.toThrow();
    }
    for (const code of ["WAIT_TIMEOUT", "ONCHAIN_FAILED", "SIMULATION_FAILED"]) {
      await expect(submit("f", [], vi.fn().mockRejectedValue(failure(code)), backup)).rejects.toThrow();
    }
    await expect(submit("f", [], vi.fn().mockRejectedValue(new Error("socket")), backup)).rejects.toThrow();
    expect(backup).not.toHaveBeenCalled();
  });

  it("never resends when the outcome is unknown", async () => {
    const send = vi.fn().mockRejectedValue(failure("WAIT_TIMEOUT"));
    await expect(submit("f", [], send)).rejects.toThrow();
    expect(send).toHaveBeenCalledTimes(1);
  });
});
