import { cacheLife } from "next/cache";
import { Client } from "@/bindings/showup/client";
import { CONFIG, contractIdFor, type Instance } from "../config";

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
  if (!result.isOk()) throw new Error("No such event");
  const { title, capacity } = result.unwrap().input;
  return { title, capacity };
}
