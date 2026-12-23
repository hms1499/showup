import { describe, expect, it, vi } from "vitest";
import type { Event, Reservation } from "@/bindings/showup/types";
import { eventBatches, pickYours } from "./organized";

const ME = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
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

describe("pickYours", () => {
  const spot = (tag: string) => ({ spot: 3, status: { tag } }) as Reservation;
  it("keeps what someone organizes or has a spot at, and skips archived events", () => {
    const events = new Map([[5, event("G2")], [3, event("G1")], [2, event("G2")]]);
    const spots = new Map([[4, spot("Reserved")], [2, spot("CheckedIn")]]);
    expect(pickYours([5, 4, 3, 2], events, spots, "G1")).toEqual([
      { id: 3, event: event("G1") },
      { id: 2, event: event("G2"), mine: spot("CheckedIn") },
    ]);
  });
  it("leaves out a spot that was given up", () => {
    expect(pickYours([1], new Map([[1, event("G2")]]), new Map([[1, spot("GaveUp")]]), "G1")).toEqual([]);
  });
});

describe("readYourEvents", () => {
  it("settles both instances before it fails, so no read goes on after the error", async () => {
    vi.resetModules();
    const log: string[] = [];
    const mine = { organizer: "G1", input: {} } as Event;
    let release!: () => void;
    const slow = new Promise<void>((resolve) => (release = resolve));
    vi.doMock("./showup", () => ({
      showup: (instance: string) =>
        instance === "live"
          ? { eventCount: async () => { throw new Error("offline"); } }
          : { eventCount: async () => (await slow, 1), event: async () => mine },
    }));
    vi.doMock("@stellar/stellar-sdk", async (original) => ({
      ...(await original<object>()),
      rpc: { Server: class { getLedgerEntries = async () => (log.push("other instance read"), { entries: [] }); } },
    }));
    const { readYourEvents } = await import("./organized");
    const read = readYourEvents(ME, () => log.push("batch")).catch(() => log.push("failed"));
    setTimeout(release, 10);
    await read;
    expect(log).toEqual(["other instance read", "other instance read", "failed"]);
  });
});
