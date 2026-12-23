import { Address, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import type { Event, Reservation, Status } from "@/bindings/showup/types";
import { CONFIG, contractIdFor, type Instance } from "../config";
import { showup } from "./showup";

/** An event this person organizes, has a spot at, or both. */
export interface YourEvent {
  instance: Instance;
  id: number;
  event: Event;
  /** Spots that were taken, also once every deposit has left. Only for the organizer. */
  taken?: number;
  /** Not for a spot that was given up. */
  mine?: Reservation;
}

/** Event ids in batches of `size`, newest first. No events, no batches. */
export function eventBatches(count: number, size = 200): number[][] {
  const ids = Array.from({ length: count }, (_, i) => count - 1 - i);
  return Array.from({ length: Math.ceil(count / size) }, (_, i) => ids.slice(i * size, (i + 1) * size));
}

type Found = Omit<YourEvent, "instance">;

/** The events out of `ids`, in that order, that are this person's. An archived event is in neither map. */
export function pickYours(ids: number[], events: Map<number, Event>, spots: Map<number, Reservation>, me: string): Found[] {
  return ids.flatMap((id) => {
    const event = events.get(id);
    const spot = spots.get(id);
    const mine = spot?.status.tag === "GaveUp" ? undefined : spot;
    return event && (mine || event.organizer === me) ? [{ id, event, ...(mine && { mine }) }] : [];
  });
}

const INSTANCES: Instance[] = ["live", "fast"];
/** What the contract puts in a free spot. */
const NOBODY = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

/** One of the contract's `Key`s in its persistent storage. */
const keyFor = (instance: Instance, name: "Event" | "Roster" | "Reservation", id: number, attendee?: string) =>
  xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: Address.fromString(contractIdFor(instance)).toScAddress(),
      key: xdr.ScVal.scvVec([
        xdr.ScVal.scvSymbol(name),
        xdr.ScVal.scvU32(id),
        ...(attendee ? [Address.fromString(attendee).toScVal()] : []),
      ]),
      durability: xdr.ContractDataDurability.persistent,
    }),
  );

/** The entries that exist, by event id. Archived entries are missing. */
async function read<T>(server: rpc.Server, keys: xdr.LedgerKey[], decode: (value: xdr.ScVal, id: number) => T | Promise<T>) {
  const found = new Map<number, T>();
  if (keys.length === 0) return found;
  const { entries } = await server.getLedgerEntries(...keys);
  for (const entry of entries) {
    const [, id] = scValToNative((entry.key.value as xdr.LedgerKeyContractData).key) as [string, number];
    found.set(id, await decode((entry.val.value as xdr.ContractDataEntry).val, id));
  }
  return found;
}

/** The contract's enums come out of the ledger as `["Reserved"]`. */
function reservationFrom(value: xdr.ScVal): Reservation {
  const { spot, status } = scValToNative(value) as { spot: number; status: [Status["tag"]] };
  return { spot, status: { tag: status[0], values: undefined } };
}

/**
 * Calls `onBatch` with the events that are `me`'s, one batch of ledger entries at a time, newest first.
 * shortcut: reads every event's entry; past ~5,000 events per instance, add an index
 */
export async function readYourEvents(me: string, onBatch: (found: YourEvent[]) => void): Promise<void> {
  const server = new rpc.Server(CONFIG.rpcUrl);
  // Wait for both, so a late batch from one never follows the failure of the other.
  const results = await Promise.allSettled(
    INSTANCES.map(async (instance) => {
      const api = showup(instance);
      const count = await api.eventCount();
      for (const ids of eventBatches(count)) {
        const [events, spots] = await Promise.all([
          read(server, ids.map((id) => keyFor(instance, "Event", id)), async (value, id) => {
            try {
              return scValToNative(value) as Event;
            } catch {
              // The entry can't be decoded here, so ask the contract.
              return api.event(id);
            }
          }),
          read(server, ids.map((id) => keyFor(instance, "Reservation", id, me)), reservationFrom),
        ]);
        const known = new Map([...events].flatMap(([id, event]) => (event ? [[id, event] as const] : [])));
        const found = pickYours(ids, known, spots, me);
        // An event's own counts drop to zero as deposits leave. The roster still has everyone.
        const taken = await read(
          server,
          found.filter(({ event }) => event.organizer === me).map(({ id }) => keyFor(instance, "Roster", id)),
          (value) => (scValToNative(value) as string[]).filter((guest) => guest !== NOBODY).length,
        );
        if (found.length) onBatch(found.map((f) => ({ instance, ...f, taken: taken.get(f.id) })));
      }
    }),
  );
  const failed = results.find((r) => r.status === "rejected");
  if (failed) throw failed.reason;
}
