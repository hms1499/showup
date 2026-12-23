import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ActionError, NO_PROMPT } from "../errors";
import { createAction } from "./action";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const unsure = new ActionError("WAIT_TIMEOUT", "x");
function setup(run: () => Promise<unknown>, confirm: () => Promise<boolean> = async () => false) {
  const spies = { run: vi.fn(run), confirm: vi.fn(confirm) };
  const action = createAction();
  return { ...spies, action, start: () => action.start(spies.run, spies.confirm) };
}

describe("createAction", () => {
  it("finishes when the call goes through", async () => {
    const { action, start, confirm } = setup(async () => {});
    const done = start();
    expect(action.get().state).toBe("working");
    expect(await done).toBe(true);
    expect(action.get()).toEqual({ state: "done", message: "" });
    expect(confirm).not.toHaveBeenCalled();
  });

  it("checks the ledger when the answer is lost, and sends only once", async () => {
    let landed = false;
    const { action, start, run } = setup(async () => { throw unsure; }, async () => landed);
    const done = start();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(action.get().state).toBe("confirming");
    landed = true;
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await done).toBe(true);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("waits until the submission can't land anymore before giving up", async () => {
    const { action, start } = setup(async () => { throw unsure; });
    void start();
    await vi.advanceTimersByTimeAsync(74_000);
    expect(action.get().state).toBe("confirming");
    await vi.advanceTimersByTimeAsync(5_000);
    expect(action.get().state).toBe("failed");
    expect(action.get().message).not.toBe("");
  });

  it("looks before sending again after giving up", async () => {
    let landed = false;
    const { action, start, run } = setup(async () => { throw unsure; }, async () => landed);
    void start();
    await vi.advanceTimersByTimeAsync(80_000);
    landed = true;
    await start();
    expect(action.get().state).toBe("done");
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("won't send again while the ledger can't be read", async () => {
    const { action, start, run } = setup(
      async () => { throw unsure; },
      async () => { throw new Error("offline"); },
    );
    void start();
    await vi.advanceTimersByTimeAsync(80_000);
    await start();
    expect(action.get().state).toBe("failed");
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("says nothing happened when the passkey prompt is closed", async () => {
    const { action, start } = setup(async () => { throw new DOMException("no", "NotAllowedError"); });
    expect(await start()).toBe(false);
    expect(action.get()).toEqual({ state: "failed", message: NO_PROMPT });
  });

  it("explains a refusal", async () => {
    const { action, start } = setup(async () => { throw new Error("Error(Contract, #8)"); });
    await start();
    expect(action.get()).toEqual({ state: "failed", message: "The last spot was just taken. Nothing was charged." });
  });

  it("sends once for a double tap", async () => {
    const { start, run } = setup(async () => {});
    await Promise.all([start(), start()]);
    expect(run).toHaveBeenCalledTimes(1);
  });
});
