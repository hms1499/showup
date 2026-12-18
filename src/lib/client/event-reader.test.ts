import { beforeEach, expect, it, vi } from "vitest";
import type { Event } from "@/bindings/showup/types";
import { createEventReader, type EventData } from "./event-reader";

const at = (held: number, checked_in = 0) => ({ held, checked_in, input: { capacity: 200 } }) as Event;
const api = { event: vi.fn(), config: vi.fn(), reservation: vi.fn(), attendees: vi.fn() };
const show = vi.fn<(data: EventData | null) => void>();
const fail = vi.fn();
const reader = () => createEventReader(api, 12, undefined, show, fail);

beforeEach(() => {
  vi.resetAllMocks();
  api.attendees.mockImplementation(async () => []);
});

it("reads the guest list again only when someone came or went", async () => {
  const read = reader();
  api.event.mockResolvedValue(at(2));
  await read();
  await read();
  expect(api.attendees).toHaveBeenCalledTimes(1);
  expect(show.mock.lastCall![0]!.guests).toBe(show.mock.calls[0][0]!.guests);
  api.event.mockResolvedValue(at(1, 1));
  await read();
  expect(api.attendees).toHaveBeenCalledTimes(2);
});

it("still reads the whole list now and then, for a spot that changed hands between two looks", async () => {
  const read = reader();
  api.event.mockResolvedValue(at(2));
  for (let i = 0; i < 7; i++) await read();
  expect(api.attendees).toHaveBeenCalledTimes(2);
});

it("drops an answer that arrives after a newer one", async () => {
  const read = reader();
  let late: (event: Event) => void = () => {};
  api.event.mockReturnValueOnce(new Promise((resolve) => (late = resolve))).mockResolvedValue(at(5));
  const slow = read();
  await read();
  late(at(4));
  await slow;
  expect(show).toHaveBeenCalledTimes(1);
  expect(show.mock.calls[0][0]!.event.held).toBe(5);
});

it("says so when there is no such event, and when there is no answer", async () => {
  const read = reader();
  api.event.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("offline"));
  await read();
  expect(show).toHaveBeenLastCalledWith(null);
  await read();
  expect(fail).toHaveBeenCalledTimes(1);
});
