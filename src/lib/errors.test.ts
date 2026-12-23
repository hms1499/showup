import { SmartAccountError, SmartAccountErrorCode } from "smart-account-kit";
import { describe, expect, it, vi } from "vitest";
import { ActionError, messageFor } from "./errors";

const contractError = (code: number) =>
  new Error(`HostError: Error(Contract, #${code})\n\nEvent log (newest first): ...`);
const CODES = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];

describe("messageFor", () => {
  it("treats a closed passkey prompt as a change of mind", () => {
    const closed = new DOMException("The operation was not allowed", "NotAllowedError");
    const wrapped = new SmartAccountError("no", SmartAccountErrorCode.TRANSACTION_SIGNING_FAILED, { cause: closed });
    const renamed = Object.assign(new Error("aborted"), { name: "AbortError" });
    for (const error of [closed, wrapped, renamed]) expect(messageFor(error).kind).toBe("dismissed");
  });

  it("has a plain sentence of its own for every failure we know", () => {
    const known = [
      ...[1, 2, 3, 4, 5, 6].map(contractError),
      ...CODES.map(contractError),
      new Error("HostError: Error(Crypto, InvalidInput)"),
      ...[
        "FEE_SERVICE_UNAVAILABLE", "RATE_LIMITED", "ONCHAIN_FAILED",
        "SIGN_IN_UNAVAILABLE", "NO_ACCOUNT", "NO_PASSKEYS", "NOT_SIGNED_IN", "NOT_ENOUGH_USDC", "NO_TRUSTLINE",
      ].map((code) => new ActionError(code, "internal detail")),
    ].map(messageFor);
    expect(known.map((m) => m.kind)).toEqual(known.map(() => "known"));
    const texts = known.map((m) => m.text);
    expect(new Set(texts).size).toBe(texts.length);
    for (const text of texts) {
      expect(text).not.toMatch(/wallet|\bgas\b|token|sign transaction|contract|internal detail/i);
    }
  });

  it("says what is wrong with the USDC", () => {
    const text = (code: string) => messageFor(new ActionError(code, "x")).text;
    expect(text("NOT_ENOUGH_USDC")).toBe("Your ShowUp account doesn't have enough USDC for this.");
    expect(text("NO_TRUSTLINE")).toBe("That address needs a USDC trustline first.");
  });

  it("treats every spending limit at the fee service as one thing", () => {
    const text = (code: string) => messageFor(new ActionError(code, "x")).text;
    expect(text("FEE_LIMIT_EXCEEDED")).toBe(text("FEE_SERVICE_UNAVAILABLE"));
    expect(text("POOL_CAPACITY")).toBe(text("FEE_SERVICE_UNAVAILABLE"));
  });

  it("reads the contract's reason through the fee service's answer", () => {
    const error = new ActionError("SIMULATION_FAILED", "HostError: Error(Contract, #8)");
    expect(messageFor(error)).toEqual(messageFor(contractError(8)));
  });

  it("logs only an error it has no words for", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const surprise = new Error("internal detail");
    messageFor(new ActionError("NO_ACCOUNT", "x"));
    messageFor(surprise);
    expect(log.mock.calls).toEqual([["showup:", surprise]]);
    log.mockRestore();
  });

  it.each([new ActionError("WAIT_TIMEOUT", "x"), new ActionError("UNSURE", "x"), new TypeError("Failed to fetch"), "?", undefined])(
    "admits it doesn't know about %o",
    (error) => expect(messageFor(error).kind).toBe("unknown"),
  );
});
