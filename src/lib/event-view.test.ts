import { describe as group, expect, it } from "vitest";
import type { Event, Reservation } from "@/bindings/showup/types";
import { describe, linkTo } from "./event-view";

const START = 1_000_000;
const END = START + 7_200;
const DAY = 86_400;
const cfg = { cutoff_secs: BigInt(DAY), grace_secs: BigInt(DAY) };
const ME = "me";
const ORGANIZER = "organizer";

function event(changes: Partial<Event> = {}): Event {
  return {
    organizer: ORGANIZER, door_key: new Uint8Array(32), held: 3, checked_in: 0,
    cancelled: false, settled: false, ...changes,
    input: {
      title: "t", place: "p", timezone: "UTC", capacity: 5, deposit: 50_000_000n, fund: 0,
      starts_at: BigInt(START), ends_at: BigInt(END),
    },
  };
}
const mine = (tag: Reservation["status"]["tag"]): Reservation =>
  ({ spot: 1, status: { tag, values: undefined } });
const view = (e: Event, now: number, reservation?: Reservation, me: string | undefined = ME) =>
  describe(e, reservation, me, now, cfg);

group("phase", () => {
  it.each([
    ["open", {}, START - 1],
    ["started", {}, START],
    ["closing", {}, END],
    ["closing", {}, END + DAY],
    ["needs-refunds", {}, END + DAY + 1],
    ["needs-settling", { checked_in: 1 }, END + DAY + 1],
    ["settled", { checked_in: 1, held: 0, settled: true }, END + DAY + 1],
    ["settled", { checked_in: 3, held: 0 }, END + DAY + 1],
    ["settled", { held: 0 }, END + DAY + 1],
    ["needs-refunds", { cancelled: true }, START - 1],
    ["cancelled", { cancelled: true, held: 0 }, START - 1],
  ] as const)("is %s for %o at %i", (phase, changes, now) => {
    expect(view(event(changes), now).phase).toBe(phase);
  });
});

group("my spot", () => {
  const after = END + DAY + 1;
  it.each([
    ["none", undefined, {}, START - 1],
    ["held", "Reserved", {}, START - 1],
    ["held", "Reserved", { checked_in: 1 }, END + DAY],
    ["held", "Reserved", {}, after],
    ["held", "Reserved", { cancelled: true, checked_in: 1 }, after],
    ["missed", "Reserved", { checked_in: 1 }, after],
    ["missed", "Reserved", { checked_in: 1, held: 0, settled: true }, after],
    ["returned", "CheckedIn", { checked_in: 1 }, START],
    ["returned", "Refunded", { cancelled: true }, START],
    ["returned", "GaveUp", {}, START - 1],
  ] as const)("is %s for %s", (spot, tag, changes, now) => {
    expect(view(event(changes), now, tag && mine(tag)).spot).toBe(spot);
  });
});

group("what I can do", () => {
  const early = START - DAY;
  it("save a spot until the start, if there is room", () => {
    expect(view(event(), START - 1).canReserve).toBe(true);
    expect(describe(event(), undefined, undefined, START - 1, cfg).canReserve).toBe(true);
    expect(view(event(), START).canReserve).toBe(false);
    expect(view(event({ cancelled: true }), early).canReserve).toBe(false);
    expect(view(event({ held: 4, checked_in: 1 }), early)).toMatchObject({ canReserve: false, spotsLeft: 0 });
  });

  it("save a spot again after giving one up, but never two", () => {
    expect(view(event(), early, mine("GaveUp")).canReserve).toBe(true);
    expect(view(event(), early, mine("Reserved")).canReserve).toBe(false);
    expect(view(event(), START - 1, mine("CheckedIn")).canReserve).toBe(false);
  });

  it("give up a spot up to the very second of the cutoff", () => {
    expect(view(event(), early, mine("Reserved")).canGiveUp).toBe(true);
    expect(view(event(), early + 1, mine("Reserved")).canGiveUp).toBe(false);
    expect(view(event(), early).canGiveUp).toBe(false);
    expect(view(event({ cancelled: true }), early, mine("Reserved")).canGiveUp).toBe(false);
  });

  it("check people in from two hours before until the grace period ends", () => {
    const at = (now: number, changes = {}) => view(event(changes), now).canCheckIn;
    expect([START - 7_201, START - 7_200, END + DAY, END + DAY + 1].map((now) => at(now))).toEqual(
      [false, true, true, false],
    );
    expect(at(START, { cancelled: true })).toBe(false);
  });

  it("cancel the event until the grace period ends, and only once", () => {
    const at = (now: number, changes = {}) => view(event(changes), now).canCancel;
    expect([START - 1, END + DAY, END + DAY + 1].map((now) => at(now))).toEqual([true, true, false]);
    expect(at(START, { cancelled: true })).toBe(false);
  });

  it("count the spots left", () => {
    expect(view(event({ checked_in: 1 }), START).spotsLeft).toBe(1);
  });
});

group("organizer", () => {
  it("is recognised only when signed in, even while holding a spot", () => {
    expect(view(event(), START, mine("Reserved"), ORGANIZER)).toMatchObject({ isOrganizer: true, spot: "held" });
    expect(view(event(), START).isOrganizer).toBe(false);
    expect(describe(event(), undefined, undefined, START, cfg).isOrganizer).toBe(false);
  });
});

group("forfeitsAt", () => {
  it("is set only when someone was checked in and I was not", () => {
    const at = (tag: Reservation["status"]["tag"] | undefined, changes = {}) =>
      view(event(changes), END, tag && mine(tag)).forfeitsAt;
    expect(at("Reserved", { checked_in: 1 })).toBe(END + DAY);
    expect(at("Reserved")).toBeNull();
    expect(at("CheckedIn", { checked_in: 1 })).toBeNull();
    expect(at(undefined, { checked_in: 1 })).toBeNull();
    expect(at("Reserved", { checked_in: 1, cancelled: true })).toBeNull();
  });
});

// Anyone can write a place, and it is shown to people who trust the organizer.
it.each([
  ["https://meet.example.com/rooftop?x=1#y", true],
  ["12 Lê Quý Đôn, Quận 3", false],
  ["https://meet.example.com, room 2", false],
  ["http://meet.example.com", false],
  ["javascript:alert(1)", false],
  ["https://meet.google.com@evil.example/", false],
  ["https://", false],
])("makes a link of %s: %s", (place, yes) => {
  expect(linkTo(place)).toBe(yes ? place : undefined);
});
