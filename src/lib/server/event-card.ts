import { cacheLife } from "next/cache";
import { Client } from "@/bindings/showup/client";
import { CONFIG, contractIdFor, type Instance } from "../config";

const NO_SUCH_EVENT = "No such event";

/** True when the ledger answered that the event is missing, false for a network failure. */
export const isMissingEvent = (error: unknown) => error instanceof Error && error.message === NO_SUCH_EVENT;

/** For link previews. These can't change once the event exists. Throws until then, because Next keeps answers but not errors. */
export async function eventCard(instance: Instance, eventId: number): Promise<{ title: string; capacity: number }> {
  "use cache";
  cacheLife("hours");
  const client = new Client({
    contractId: contractIdFor(instance),
    rpcUrl: CONFIG.rpcUrl,
    networkPassphrase: CONFIG.networkPassphrase,
  });
  const { result } = await client.get_event({ event_id: eventId });
  if (!result.isOk()) throw new Error(NO_SUCH_EVENT);
  const { title, capacity } = result.unwrap().input;
  return { title, capacity };
}
