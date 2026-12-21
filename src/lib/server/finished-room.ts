import { cacheLife } from "next/cache";
import { Client } from "@/bindings/showup/client";
import { CONFIG, contractIdFor } from "../config";
import deployments from "../../../deployments.json";

const client = () =>
  new Client({ contractId: contractIdFor("fast"), rpcUrl: CONFIG.rpcUrl, networkPassphrase: CONFIG.networkPassphrase });

/** The finished demo event as it ended: its room and each taken spot's status. A finished event can't change. */
export async function finishedRoom(): Promise<{ title: string; capacity: number; seats: [number, string][] }> {
  "use cache";
  cacheLife("days");
  const event_id = deployments.finishedDemo;
  const { result } = await client().get_event({ event_id });
  if (!result.isOk()) throw new Error("No such event");
  const { title, capacity } = result.unwrap().input;
  const pages = await Promise.all(
    Array.from({ length: Math.ceil(capacity / 50) }, (_, i) => client().list_attendees({ event_id, start: i * 50, limit: 50 })),
  );
  const seats = pages.flatMap((page) => page.result.unwrap()).map(([spot, , status]): [number, string] => [spot, status.tag]);
  return { title, capacity, seats };
}

/** The fund the example event's missing deposits go to. */
export async function firstFundName(): Promise<string> {
  "use cache";
  cacheLife("days");
  const { result } = await client().get_config();
  return result.funds[0].name;
}
