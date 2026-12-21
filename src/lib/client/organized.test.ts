import { describe, expect, it } from "vitest";
import type { Event } from "@/bindings/showup/types";
import { eventBatches, pickOrganized } from "./organized";

const event = (organizer: string) => ({ organizer }) as Event;

describe("eventBatches", () => {
  it("lists ids newest first, 200 to a batch", () => {
    const batches = eventBatches(450);
    expect(batches.map((b) => b.length)).toEqual([200, 200, 50]);
    expect(batches[0][0]).toBe(449);
    expect(batches[2].at(-1)).toBe(0);
  });
  it("makes no batch for no events, so no call is made with no keys", () => {
    expect(eventBatches(0)).toEqual([]);
  });
});

describe("pickOrganized", () => {
  it("keeps this organizer's events and skips archived ones", () => {
    const mine = event("G1");
    expect(pickOrganized([5, 4, 3], [event("G2"), undefined, mine], "G1")).toEqual([{ id: 3, event: mine }]);
  });
});
