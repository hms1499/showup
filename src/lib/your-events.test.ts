import { expect, it } from "vitest";
import type { Config, Event, Reservation } from "@/bindings/showup/types";
import type { YourEvent } from "./client/organized";
import { arrange, groupBy } from "./your-events";

const NOW = 1_000_000;
const DAY = 86_400;
const cfg = { cutoff_secs: BigInt(DAY), grace_secs: BigInt(DAY) } as Config;

function found(id: number, startsIn: number, event: Partial<Event> = {}, mine?: Reservation["status"]["tag"]): YourEvent {
  return {
    instance: "live", id,
    event: {
      organizer: "someone", held: 0, checked_in: 0, cancelled: false, settled: false, ...event,
      input: { capacity: 5, starts_at: BigInt(NOW + startsIn), ends_at: BigInt(NOW + startsIn + 3_600) },
    } as Event,
    ...(mine && { mine: { spot: 1, status: { tag: mine, values: undefined } } }),
  };
}

it("splits by what is left to do, each list in its own order", () => {
  const lists = arrange([
    found(1, 9 * DAY),
    found(2, DAY),
    found(3, -60),
    found(4, -9 * DAY),
    found(5, -5 * DAY),
    found(6, -5 * DAY, { organizer: "me", held: 1, checked_in: 1 }),
    found(7, -6 * DAY, { organizer: "me", held: 1 }),
    found(8, 3 * DAY, { cancelled: true, held: 1 }, "Reserved"),
    found(9, 3 * DAY, { cancelled: true }, "Refunded"),
    // A no-show can't do anything about it.
    found(10, -4 * DAY, { held: 1, checked_in: 1 }, "Reserved"),
  ], "me", { live: cfg }, NOW);
  expect(lists.needs.map(({ id, needs }) => [id, needs])).toEqual([
    [7, "Deposits to return"], [6, "Needs closing"], [8, "Deposit due back"],
  ]);
  expect(lists.upcoming.map(({ id }) => id)).toEqual([3, 2, 1]);
  expect(lists.past.map(({ id }) => id)).toEqual([9, 10, 5, 4]);
});

it("groups under one heading each, in order", () => {
  expect(groupBy(["b1", "a1", "b2"], (item) => item[0])).toEqual([["b", ["b1", "b2"]], ["a", ["a1"]]]);
});
