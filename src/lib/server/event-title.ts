import { cacheLife } from "next/cache";
import { Client } from "@/bindings/showup/client";
import { CONFIG, contractIdFor, type Instance } from "../config";

/** For link previews. A title can't change once the event exists. */
export async function eventTitle(instance: Instance, eventId: number): Promise<string | null> {
  "use cache";
  cacheLife("hours");
  const client = new Client({
    contractId: contractIdFor(instance),
    rpcUrl: CONFIG.rpcUrl,
    networkPassphrase: CONFIG.networkPassphrase,
  });
  const { result } = await client.get_event({ event_id: eventId });
  return result.isOk() ? result.unwrap().input.title : null;
}
