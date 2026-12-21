import { cacheLife } from "next/cache";
import { Client } from "@/bindings/showup/client";
import { CONFIG, contractIdFor, type Instance } from "../config";

/** For link previews. `null` means no such event yet. A network failure throws, which Next never keeps. */
export async function eventCard(instance: Instance, eventId: number): Promise<{ title: string; capacity: number } | null> {
  "use cache";
  const client = new Client({
    contractId: contractIdFor(instance),
    rpcUrl: CONFIG.rpcUrl,
    networkPassphrase: CONFIG.networkPassphrase,
  });
  const { result } = await client.get_event({ event_id: eventId });
  if (!result.isOk()) {
    // Ids are sequential: the next event can appear in seconds, so a miss is kept only briefly.
    cacheLife("seconds");
    return null;
  }
  cacheLife("hours");
  const { title, capacity } = result.unwrap().input;
  return { title, capacity };
}
