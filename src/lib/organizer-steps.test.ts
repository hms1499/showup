import { describe, expect, it } from "vitest";
import type { Event } from "@/bindings/showup/types";
import { describe as look } from "./event-view";
import { organizerSteps } from "./organizer-steps";

const START = 1_000_000;
const END = START + 7_200;
const DAY = 86_400;
const cfg = { cutoff_secs: BigInt(DAY), grace_secs: BigInt(DAY) };

/** What the organizer reads at `now`, with `held` deposits in the contract and `came` checked in. */
function steps(now: number, held: number, came = 0, changes: Partial<Event> = {}) {
  const event: Event = {
    organizer: "me", door_key: new Uint8Array(32), held, checked_in: came, cancelled: false, settled: false, ...changes,
    input: {
      title: "t", place: "p", timezone: "UTC", capacity: 5, deposit: 50_000_000n, fund: 0,
      starts_at: BigInt(START), ends_at: BigInt(END),
    },
  };
  return organizerSteps({
    event, view: look(event, undefined, "me", now, cfg), fund: "the fund", doorsAt: "DOORS", startsAt: "START", closesAt: "CLOSES",
  });
}
const NO_LINK = "Sign-ups closed when the event started, so there’s no link to share anymore.";
const COME_BACK = "Check-in closes CLOSES. Then come back to close the event.";

describe("organizerSteps", () => {
  it("before the doors open: share the link", () => {
    expect(steps(START - DAY, 3)).toEqual({
      step: 0,
      now: "Share the link. Guests can save a spot until the event starts, START.",
      next: "Check-in opens DOORS.",
    });
    expect(steps(START - DAY, 0)?.now).toMatch(/^Share the link\./);
    // Nobody can use the link while the event is full.
    expect(steps(START - DAY, 5)).toMatchObject({ step: 0, now: "Every spot is taken. There’s nothing to do until check-in opens." });
  });

  it("once the doors are open: check in, and the link still works", () => {
    const link = " You can still share the link until the event starts, START.";
    expect(steps(START - 7_200, 3)).toEqual({ step: 1, now: `Check in your guests.${link}`, next: COME_BACK });
    expect(steps(START - 1, 0)).toEqual({ step: 1, now: `Nobody has saved a spot yet.${link}`, next: "Check-in closes CLOSES." });
    expect(steps(START - 1, 0, 2)?.now).toBe(`Everyone so far has arrived.${link}`);
    expect(steps(START - 1, 2, 3)?.now).toBe("Check in your guests. Every spot is taken.");
  });

  it("once it has started: say why the link is gone", () => {
    expect(steps(START, 3, 1)).toEqual({ step: 1, now: `Check in your guests. ${NO_LINK}`, next: COME_BACK });
    // With nothing held there will be nothing to close.
    expect(steps(START, 0, 5)).toEqual({ step: 1, now: `Everyone has arrived. ${NO_LINK}`, next: "Nothing. Every deposit is back with its guest." });
    expect(steps(START, 0)).toEqual({ step: 1, now: `Nobody saved a spot. ${NO_LINK}`, next: "Nothing. There are no deposits to return." });
  });

  it("after the end: a last chance to check someone in", () => {
    expect(steps(END, 1, 3)).toEqual({
      step: 1, now: "The event has ended. You can still check in someone who was there.", next: COME_BACK,
    });
    expect(steps(END + DAY, 0, 3)).toEqual({
      step: 1, now: "The event has ended, and everyone has arrived.", next: "Nothing. Every deposit is back with its guest.",
    });
    expect(steps(END, 0)?.now).toBe("The event has ended. Nobody saved a spot.");
  });

  it("when deposits are left: close it", () => {
    const next = "Nothing. This is the last step.";
    expect(steps(END + DAY + 1, 3, 2)).toEqual({
      step: 2, now: "Close the event. 3 guests weren’t checked in, so their $15 goes to the fund.", next,
    });
    expect(steps(END + DAY + 1, 1, 2)?.now).toBe("Close the event. 1 guest wasn’t checked in, so their $5 goes to the fund.");
    expect(steps(END + DAY + 1, 3)).toEqual({
      step: 2, now: "Return the deposits. Nobody was checked in, so everyone gets their money back.", next,
    });
  });

  it("closed or cancelled: nothing more to say", () => {
    expect(steps(END + DAY + 1, 0, 3, { settled: true })).toEqual({ step: 3 });
    expect(steps(START - DAY, 3, 0, { cancelled: true })).toBeUndefined();
    expect(steps(START - DAY, 0, 0, { cancelled: true })).toBeUndefined();
  });
});
