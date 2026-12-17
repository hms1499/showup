import { describe, expect, it, vi } from "vitest";
import type { Event } from "@/bindings/showup/types";
import { ActionError } from "../errors";
import { closeEvent } from "./close-event";
import type { Guest } from "./showup";

const END = 1_000_000;
const AFTER = END + 61;
const guests = (n: number, status: Guest["status"] = "Reserved"): Guest[] =>
  Array.from({ length: n }, (_, i) => ({ spot: i + 1, address: `${status}${i}`, status }));

function api(event: Partial<Event>, list: Guest[], refund = async (_: number, who: string[]) => who.length) {
  return {
    event: async () =>
      ({ cancelled: false, settled: false, checked_in: 0, held: list.length, ...event,
         input: { ends_at: BigInt(END), capacity: 200 } }) as Event,
    config: async () => ({ grace_secs: 60n, cutoff_secs: 30n }) as never,
    attendees: async () => list,
    refund: vi.fn(refund),
    settle: vi.fn(async () => ({ hash: "h", ledger: 1 })),
  };
}

describe("closeEvent", () => {
  it("settles when someone was checked in", async () => {
    const a = api({ checked_in: 1 }, guests(2));
    expect(await closeEvent(a, 7, AFTER)).toEqual({ settled: true, refunded: 0 });
    expect(a.settle).toHaveBeenCalledWith(7);
    expect(a.refund).not.toHaveBeenCalled();
  });

  it("refunds everyone still waiting, 50 at a time, when nobody came", async () => {
    const a = api({}, [...guests(120), ...guests(3, "Refunded")]);
    expect(await closeEvent(a, 7, AFTER)).toEqual({ settled: false, refunded: 120 });
    expect(a.refund.mock.calls.map(([, who]) => who.length)).toEqual([50, 50, 20]);
    expect(a.settle).not.toHaveBeenCalled();
  });

  it("refunds a cancelled event at any time, even with check-ins", async () => {
    const a = api({ cancelled: true, checked_in: 1 }, guests(2));
    expect(await closeEvent(a, 7, END - 5_000)).toEqual({ settled: false, refunded: 2 });
  });

  it("does nothing before the grace period ends", async () => {
    const a = api({ checked_in: 1 }, guests(2));
    expect(await closeEvent(a, 7, END + 60)).toEqual({ settled: false, refunded: 0 });
    expect(a.settle).not.toHaveBeenCalled();
  });

  it("does nothing for an event that is already closed", async () => {
    const a = api({ checked_in: 1, settled: true, held: 0 }, guests(2));
    expect(await closeEvent(a, 7, AFTER)).toEqual({ settled: false, refunded: 0 });
    expect(a.settle).not.toHaveBeenCalled();
  });

  it("goes one by one when a batch fails, so one bad guest blocks nobody", async () => {
    const a = api({ cancelled: true }, guests(60), async (_, who) => {
      if (who.includes("Reserved3")) throw new Error("can't be paid");
      return who.length;
    });
    expect(await closeEvent(a, 7, END)).toEqual({ settled: false, refunded: 59 });
    expect(a.refund).toHaveBeenCalledTimes(1 + 50 + 1);
  });

  it("says so when no deposit could be returned", async () => {
    const a = api({ cancelled: true }, guests(2), async () => { throw new Error("can't be paid"); });
    await expect(closeEvent(a, 7, END)).rejects.toThrow("can't be paid");
  });

  it.each(["RATE_LIMITED", "FEE_LIMIT_EXCEEDED"])("stops at once when nobody pays the fees: %s", async (code) => {
    const a = api({ cancelled: true }, guests(60), async () => { throw new ActionError(code, "x"); });
    await expect(closeEvent(a, 7, END)).rejects.toMatchObject({ code });
    expect(a.refund).toHaveBeenCalledTimes(1);
  });
});
