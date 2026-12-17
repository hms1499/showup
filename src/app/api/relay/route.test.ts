import { PluginExecutionError } from "@openzeppelin/relayer-plugin-channels";
import { Contract } from "@stellar/stellar-sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CONFIG } from "@/lib/config";
import { ActionError, messageFor } from "@/lib/errors";

const send = vi.fn();
vi.mock("@openzeppelin/relayer-plugin-channels", async (original) => ({
  ...(await original<object>()),
  ChannelsClient: class {
    submitSorobanTransaction = send;
  },
}));

function func(name: string) {
  const body = new Contract(CONFIG.showup.live).call(name).body;
  if (body.type !== "invokeHostFunction") throw new Error("unexpected operation");
  return body.invokeHostFunctionOp.hostFunction.toXdr("base64");
}

async function post(body: string, ip = "1.1.1.1") {
  const { POST } = await import("./route");
  const response = await POST(
    new Request("http://localhost/api/relay", {
      method: "POST",
      body,
      headers: { "x-forwarded-for": ip },
    }),
  );
  return { status: response.status, json: await response.json() };
}

const reserve = () => JSON.stringify({ func: func("reserve"), auth: [] });

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("CHANNELS_API_KEY", "test-key");
  send.mockReset().mockResolvedValue({ transactionId: "t", hash: "h", status: "confirmed" });
});

describe("POST /api/relay", () => {
  it("answers in the shape the passkey SDK reads", async () => {
    expect(await post(reserve())).toEqual({
      status: 200,
      json: { success: true, data: { transactionId: "t", hash: "h", status: "confirmed" } },
    });
  });

  it("refuses bodies over 64 KB without sending anything", async () => {
    const { status } = await post(JSON.stringify({ func: "A".repeat(65_536), auth: [] }));
    expect(status).toBe(413);
    expect(send).not.toHaveBeenCalled();
  });

  it("refuses broken JSON", async () => {
    expect((await post("{")).status).toBe(400);
  });

  it("limits door work and everything else separately", async () => {
    for (let i = 0; i < 300; i++) expect((await post(reserve())).status).toBe(200);
    const limited = await post(reserve());
    expect(limited.status).toBe(429);
    expect(limited.json.data.code).toBe("RATE_LIMITED");
    const checkIn = JSON.stringify({ func: func("check_in"), auth: [] });
    for (let i = 0; i < 300; i++) expect((await post(checkIn)).status).toBe(200);
    expect((await post(checkIn)).status).toBe(429);
    expect((await post(reserve(), "2.2.2.2")).status).toBe(200);
  });

  it("says so when nobody can pay", async () => {
    vi.stubEnv("CHANNELS_API_KEY", "");
    vi.stubGlobal("fetch", async () => new Response("", { status: 429 }));
    const { status, json } = await post(reserve());
    expect(status).toBe(503);
    expect(json.data.code).toBe("FEE_SERVICE_UNAVAILABLE");
  });

  it("passes the fee service's error code on", async () => {
    send.mockRejectedValue(new PluginExecutionError("spent", { code: "SIMULATION_FAILED" }));
    const { status, json } = await post(reserve());
    expect(status).toBe(502);
    expect(json).toEqual({ success: false, error: "spent", data: { code: "SIMULATION_FAILED" } });
  });

  it("passes the contract's own reason on", async () => {
    // As the service answered on 17 December 2026.
    send.mockRejectedValue(new PluginExecutionError("Simulation failed", {
      code: "SIMULATION_FAILED",
      details: { authMode: "enforce", error: "HostError: Error(Contract, #8)" },
    }));
    const { json } = await post(reserve());
    expect(messageFor(new ActionError(json.data.code, json.error)).text).toMatch(/^The last spot was just taken/);
  });
});
