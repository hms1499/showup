import { isUnsure, messageFor } from "../errors";

export interface ActionStatus {
  state: "idle" | "working" | "confirming" | "done" | "failed";
  message: string;
}

/** The fee service builds submissions that stay valid for 60 seconds. */
const CAN_LAND_MS = 75_000;
const LOOK_EVERY_MS = 3_000;
const IDLE: ActionStatus = { state: "idle", message: "" };

/**
 * One thing a person can do that moves money. It never sends a second time
 * while the first might still land: after a lost answer it looks at the ledger
 * with `confirm` until that is settled.
 */
export function createAction() {
  let status = IDLE;
  let unsettled = false;
  const listeners = new Set<() => void>();

  function set(state: ActionStatus["state"], message = "") {
    status = { state, message };
    listeners.forEach((listener) => listener());
    return state === "done";
  }

  async function landed(confirm: () => Promise<boolean>, until: number): Promise<boolean> {
    while (!(await confirm().catch(() => false))) {
      if (Date.now() >= until) return false;
      await new Promise((resolve) => setTimeout(resolve, LOOK_EVERY_MS));
    }
    return true;
  }

  return {
    get: () => status,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    reset: () => void set("idle"),

    /** True once it has happened. */
    async start(run: () => Promise<unknown>, confirm: () => Promise<boolean>): Promise<boolean> {
      if (status.state === "working" || status.state === "confirming") return false;
      set("working");
      try {
        if (unsettled) {
          if (await confirm()) return finish();
          unsettled = false;
        }
        await run();
        return finish();
      } catch (error) {
        const { kind, text } = messageFor(error);
        if (kind === "dismissed") return set("idle");
        if (!isUnsure(error)) return set("failed", text);
        unsettled = true;
        set("confirming");
        return (await landed(confirm, Date.now() + CAN_LAND_MS)) ? finish() : set("failed", text);
      }
    },
  };

  function finish() {
    unsettled = false;
    return set("done");
  }
}
