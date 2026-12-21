import { Address, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import type { Event } from "@/bindings/showup/types";
import { CONFIG, contractIdFor, type Instance } from "../config";
import { showup } from "./showup";

export interface OrganizedEvent {
  instance: Instance;
  id: number;
  event: Event;
}

/** Event ids in batches of `size`, newest first. No events, no batches. */
export function eventBatches(count: number, size = 200): number[][] {
  const ids = Array.from({ length: count }, (_, i) => count - 1 - i);
  return Array.from({ length: Math.ceil(count / size) }, (_, i) => ids.slice(i * size, (i + 1) * size));
}

/** `events[i]` is the event with id `ids[i]`, or undefined when its entry is archived. */
export function pickOrganized(ids: number[], events: (Event | undefined)[], organizer: string) {
  return ids.flatMap((id, i) => (events[i]?.organizer === organizer ? [{ id, event: events[i]! }] : []));
}

const INSTANCES: Instance[] = ["live", "fast"];

// `Key::Event(id)` in the contract's persistent storage.
const keyFor = (instance: Instance, id: number) =>
  xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: Address.fromString(contractIdFor(instance)).toScAddress(),
      key: xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Event"), xdr.ScVal.scvU32(id)]),
      durability: xdr.ContractDataDurability.persistent,
    }),
  );

/**
 * Calls `onBatch` with the events `organizer` made, one batch of ledger entries at a time, newest first.
 * shortcut: reads every event's entry; past ~5,000 events per instance, add an index
 */
export async function readOrganized(organizer: string, onBatch: (found: OrganizedEvent[]) => void): Promise<void> {
  const server = new rpc.Server(CONFIG.rpcUrl);
  // Wait for both, so a late batch from one never follows the failure of the other.
  const results = await Promise.allSettled(
    INSTANCES.map(async (instance) => {
      const api = showup(instance);
      const count = await api.eventCount();
      for (const ids of eventBatches(count)) {
        const { entries } = await server.getLedgerEntries(...ids.map((id) => keyFor(instance, id)));
        // Archived entries are missing, so match each entry to its id by its key.
        const byId = new Map<number, Event>();
        for (const entry of entries) {
          const [, id] = scValToNative((entry.key.value as xdr.LedgerKeyContractData).key) as [string, number];
          try {
            byId.set(id, scValToNative((entry.val.value as xdr.ContractDataEntry).val) as Event);
          } catch {
            // The entry can't be decoded here, so ask the contract.
            const event = await api.event(id);
            if (event) byId.set(id, event);
          }
        }
        const found = pickOrganized(ids, ids.map((id) => byId.get(id)), organizer);
        if (found.length) onBatch(found.map((f) => ({ instance, ...f })));
      }
    }),
  );
  const failed = results.find((r) => r.status === "rejected");
  if (failed) throw failed.reason;
}
