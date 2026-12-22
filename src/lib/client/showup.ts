import { scValToNative } from "@stellar/stellar-sdk";
import { Client } from "@/bindings/showup/client";
import type { Config, Event, EventInput, Reservation, Status } from "@/bindings/showup/types";
import { CONFIG, contractIdFor, type Instance } from "../config";
import { ActionError } from "../errors";
import { balance } from "./usdc";
import { signAndSend } from "./passkey";
import { send, type Sent } from "./submit";

export interface Guest {
  spot: number;
  address: string;
  status: Status["tag"];
}

const PAGE = 50;

/** Everything the app can ask of one ShowUp contract. Writes throw `ActionError`. */
export function showup(instance: Instance) {
  return (opened[instance] ??= open(instance));
}
const opened: Partial<Record<Instance, ReturnType<typeof open>>> = {};

function open(instance: Instance) {
  const client = new Client({
    contractId: contractIdFor(instance),
    rpcUrl: CONFIG.rpcUrl,
    networkPassphrase: CONFIG.networkPassphrase,
  });
  let config: Promise<Config> | undefined;

  return {
    async create(organizer: string, input: EventInput, doorKey: Uint8Array) {
      const sent = await signAndSend(
        await client.create_event({ organizer, input, door_key: doorKey }),
      );
      return { hash: sent.hash, eventId: returned(sent) };
    },
    async reserve(eventId: number, attendee: string, deposit: bigint) {
      // Before the passkey prompt: the asset contract's error would read as one of ShowUp's.
      if ((await balance(attendee)) < deposit) {
        throw new ActionError("NOT_ENOUGH_USDC", "Balance below the deposit");
      }
      const sent = await signAndSend(await client.reserve({ event_id: eventId, attendee }));
      return { hash: sent.hash, spot: returned(sent) };
    },
    giveUp: async (eventId: number, attendee: string) =>
      signAndSend(await client.cancel_reservation({ event_id: eventId, attendee })),
    cancel: async (eventId: number) => signAndSend(await client.cancel_event({ event_id: eventId })),
    rotateDoorKey: async (eventId: number, doorKey: Uint8Array) =>
      signAndSend(await client.set_door_key({ event_id: eventId, door_key: doorKey })),

    checkIn: async (eventId: number, attendee: string, signature: Uint8Array) =>
      send(await client.check_in({ event_id: eventId, attendee, signature })),
    /** Returns how many were paid. */
    refund: async (eventId: number, attendees: string[]) =>
      returned(await send(await client.refund({ event_id: eventId, attendees }))),
    settle: async (eventId: number) => send(await client.settle({ event_id: eventId })),

    /** Fixed at deployment, so one read is enough. */
    config(): Promise<Config> {
      config ??= client.get_config().then(
        (tx) => tx.result,
        (error) => {
          config = undefined;
          throw error;
        },
      );
      return config;
    },
    async eventCount(): Promise<number> {
      return (await client.event_count()).result;
    },
    /** A door key is made for one event, so it shows whether creating that event worked. */
    async findByDoorKey(doorKey: Uint8Array): Promise<number | undefined> {
      const count = (await client.event_count()).result;
      const newest = Array.from({ length: Math.min(count, 20) }, (_, i) => count - 1 - i);
      const events = await Promise.all(newest.map((id) => this.event(id)));
      return newest[events.findIndex((event) => String(event?.door_key) === String(doorKey))];
    },
    /** Null when there is no such event. */
    async event(eventId: number): Promise<Event | null> {
      const { result } = await client.get_event({ event_id: eventId });
      return result.isOk() ? result.unwrap() : null;
    },
    async reservation(eventId: number, attendee: string): Promise<Reservation | undefined> {
      const tx = await client.get_reservation({ event_id: eventId, attendee });
      return tx.result ?? undefined;
    },
    async attendees(eventId: number, capacity: number): Promise<Guest[]> {
      const starts = Array.from({ length: Math.ceil(capacity / PAGE) }, (_, i) => i * PAGE);
      const pages = await Promise.all(
        starts.map((start) => client.list_attendees({ event_id: eventId, start, limit: PAGE })),
      );
      return pages
        .flatMap((page) => page.result.unwrap())
        .map(([spot, address, status]) => ({ spot, address, status: status.tag }));
    },
    balance,
  };
}

function returned(sent: Sent): number {
  if (!sent.returnValue) throw new ActionError("UNSURE", "The ledger returned nothing");
  return scValToNative(sent.returnValue);
}
