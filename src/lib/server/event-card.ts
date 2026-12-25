import { cacheLife } from "next/cache";
import { Client } from "@/bindings/showup/client";
import { CONFIG, contractIdFor, type Instance } from "../config";
import { linkTo } from "../event-view";
import { formatDollars } from "../money";
import { formatWhen } from "../time";

/** For link previews. `null` means no such event yet. A network failure throws, which Next never keeps. */
export async function eventCard(instance: Instance, eventId: number): Promise<{ title: string; capacity: number; description: string } | null> {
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
  const { title, capacity, place, timezone, starts_at, ends_at, deposit } = result.unwrap().input;
  const when = formatWhen(Number(starts_at), timezone, "en", Number(ends_at));
  // A link may be a call or a map, and a long one would push the deposit out of sight.
  const where = linkTo(place) ? "" : ` · ${place}`;
  return { title, capacity, description: `${when}${where}. ${formatDollars(deposit)} deposit. Show up and get it back.` };
}
