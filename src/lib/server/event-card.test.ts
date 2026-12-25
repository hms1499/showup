import { expect, it, vi } from "vitest";
import { eventCard } from "./event-card";

const get_event = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ cacheLife: () => {} }));
vi.mock("@/bindings/showup/client", () => ({ Client: class { get_event = get_event; } }));

const input = {
  title: "Rust meetup", place: "Kreuzberg, Berlin", timezone: "Europe/Berlin", capacity: 48, deposit: 50_000_000n,
  starts_at: 1_800_464_400n, ends_at: 1_800_475_200n, // 20 January 2027, 17:00 to 20:00 UTC
};
const holds = (change: Partial<typeof input> = {}) =>
  get_event.mockResolvedValue({ result: { isOk: () => true, unwrap: () => ({ input: { ...input, ...change } }) } });

it("has what a link preview needs", async () => {
  holds();
  expect(await eventCard("live", 1)).toEqual({
    title: "Rust meetup",
    capacity: 48,
    description: expect.stringMatching(
      /^Wed, Jan 20, 6:00\s–\s9:00\sPM GMT\+1 · Kreuzberg, Berlin\. \$5 deposit\. Show up and get it back\.$/,
    ),
  });
});

it("leaves out a place that is only a link", async () => {
  holds({ place: "https://meet.example.com/rooftop" });
  expect((await eventCard("live", 1))?.description).toMatch(/GMT\+1\. \$5 deposit\./);
});

it("copes with a zone nobody knows and a deposit with cents", async () => {
  holds({ timezone: "Mars/Olympus", deposit: 25_000_000n });
  expect((await eventCard("live", 1))?.description).toMatch(/5:00\s–\s8:00\sPM UTC · Kreuzberg, Berlin\. \$2\.50 deposit\./);
});

it("answers null for an event that isn't there yet, and fails on the network", async () => {
  get_event.mockResolvedValue({ result: { isOk: () => false } });
  expect(await eventCard("live", 2)).toBeNull();
  get_event.mockRejectedValue(new Error("fetch failed"));
  await expect(eventCard("live", 3)).rejects.toThrow();
});
