import { expect, it, vi } from "vitest";
import { eventCard } from "./event-card";

const get_event = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ cacheLife: () => {} }));
vi.mock("@/bindings/showup/client", () => ({ Client: class { get_event = get_event; } }));

it("has what a link preview needs", async () => {
  const event = { input: { title: "Rust meetup", capacity: 48 } };
  get_event.mockResolvedValue({ result: { isOk: () => true, unwrap: () => event } });
  expect(await eventCard("live", 1)).toEqual({ title: "Rust meetup", capacity: 48 });
});

// Next keeps what this returns for hours, but never an error.
it("fails for an event that isn't there yet, so that isn't remembered", async () => {
  get_event.mockResolvedValue({ result: { isOk: () => false } });
  await expect(eventCard("live", 2)).rejects.toThrow();
});
