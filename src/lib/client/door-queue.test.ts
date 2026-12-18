import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ActionError } from "../errors";
import { createDoorQueue, judge } from "./door-queue";

const ATTENDEE = "CD26RHN7TNAAYT7ZNLHMYKJ5BYKMJAR5OFKAUYPVOQ7HDYZIOQD3ZDLR";
const here = { instance: "live" as const, id: 12 };
const code = `showup:1:live:12:${ATTENDEE}:Ben`;

describe("judge", () => {
  const status = (tag: "Reserved" | "CheckedIn" | "GaveUp" | "Refunded") => async () =>
    ({ spot: 7, status: { tag, values: undefined } });
  const offline = async () => { throw new Error("offline"); };

  it("needs no network for a guest on the list", async () => {
    const listed = (status: "Reserved" | "CheckedIn") => [{ address: ATTENDEE, spot: 7, status }];
    expect(await judge(code, here, listed("Reserved"), offline)).toEqual({
      ok: true, guest: { address: ATTENDEE, spot: 7, name: "Ben" },
    });
    expect(await judge(code, here, listed("CheckedIn"), offline)).toEqual({
      ok: false, message: "Spot 7 is already checked in.",
    });
  });

  it("lets a guest with a saved spot in", async () => {
    expect(await judge(code, here, [], status("Reserved"))).toEqual({
      ok: true, guest: { address: ATTENDEE, spot: 7, name: "Ben" },
    });
  });

  it("has its own message for every ticket that won't do", async () => {
    const refused = await Promise.all([
      judge("https://example.com", here, [], status("Reserved")),
      judge(code.replace(":12:", ":13:"), here, [], status("Reserved")),
      judge(code.replace("live", "fast"), here, [], status("Reserved")),
      judge(code, here, [], status("CheckedIn")),
      judge(code, here, [], status("GaveUp")),
      judge(code, here, [], status("Refunded")),
      judge(code, here, [], async () => undefined),
      judge(code, here, [], offline),
    ]);
    const messages = refused.map((r) => (r.ok ? "" : r.message));
    expect(messages.every(Boolean)).toBe(true);
    expect(messages[1]).toBe(messages[2]);
    expect(new Set(messages).size).toBe(messages.length - 1);
    expect(messages[3]).toContain("Spot 7");
  });
});

describe("createDoorQueue", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const guest = { address: ATTENDEE, spot: 7, name: "Ben" };
  const states = (queue: ReturnType<typeof createDoorQueue>) => queue.get().map((item) => item.state);

  it("returns deposits behind the scenes, several at once", async () => {
    const finish: (() => void)[] = [];
    const queue = createDoorQueue(() => new Promise<void>((resolve) => finish.push(resolve)), async () => false);
    queue.add(guest);
    queue.add({ ...guest, address: "other", spot: 8 });
    expect(states(queue)).toEqual(["returning", "returning"]);
    finish.forEach((f) => f());
    await vi.runAllTimersAsync();
    expect(states(queue)).toEqual(["returned", "returned"]);
  });

  it("takes each guest once", () => {
    const checkIn = vi.fn(async () => {});
    const queue = createDoorQueue(checkIn, async () => false);
    queue.add(guest);
    queue.add(guest);
    expect(checkIn).toHaveBeenCalledTimes(1);
  });

  it("looks at the ledger after a lost answer instead of reporting a failure", async () => {
    const checkIn = vi.fn(async () => { throw new ActionError("UNSURE", "x"); });
    const queue = createDoorQueue(checkIn, async () => true);
    queue.add(guest);
    await vi.runAllTimersAsync();
    expect(states(queue)).toEqual(["returned"]);
    expect(checkIn).toHaveBeenCalledTimes(1);
  });

  it("tries three times, then shows the reason and can be retried by hand", async () => {
    let broken = true;
    const checkIn = vi.fn(async () => { if (broken) throw new ActionError("RATE_LIMITED", "x"); });
    const queue = createDoorQueue(checkIn, async () => false);
    queue.add(guest);
    await vi.runAllTimersAsync();
    expect(checkIn).toHaveBeenCalledTimes(3);
    expect(queue.get()[0]).toMatchObject({ state: "failed", message: expect.stringContaining("Wait a minute") });
    broken = false;
    queue.add(guest);
    await vi.runAllTimersAsync();
    expect(states(queue)).toEqual(["returned"]);
  });

  it("doesn't repeat what the contract refused for good", async () => {
    const checkIn = vi.fn(async () => { throw new Error("Error(Contract, #13)"); });
    const queue = createDoorQueue(checkIn, async () => false);
    queue.add(guest);
    await vi.runAllTimersAsync();
    expect(checkIn).toHaveBeenCalledTimes(1);
    expect(states(queue)).toEqual(["failed"]);
  });

  it("names everyone still owed a deposit, so a reload can go on with them", async () => {
    const keep = vi.fn();
    let broken = true;
    const queue = createDoorQueue(async () => { if (broken) throw new ActionError("RATE_LIMITED", "x"); }, async () => false, keep);
    queue.add(guest);
    // The name stays out: it was promised to exist only on the ticket.
    expect(keep).toHaveBeenLastCalledWith([{ address: ATTENDEE, spot: 7 }]);
    await vi.runAllTimersAsync();
    expect(states(queue)).toEqual(["failed"]);
    expect(keep).toHaveBeenLastCalledWith([{ address: ATTENDEE, spot: 7 }]);
    broken = false;
    queue.add(guest);
    await vi.runAllTimersAsync();
    expect(keep).toHaveBeenLastCalledWith([]);
  });
});
