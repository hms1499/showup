import type { Reservation, Status } from "@/bindings/showup/types";
import type { Instance } from "../config";
import { ActionError, messageFor } from "../errors";
import { decodeTicket } from "../ticket";
import type { Guest } from "./showup";

export interface DoorGuest {
  address: string;
  spot: number;
  name?: string;
}
export interface DoorItem extends DoorGuest {
  state: "returning" | "returned" | "failed";
  message: string;
}
type Verdict = { ok: true; guest: DoorGuest } | { ok: false; message: string };

/**
 * Decide about a scanned or pasted ticket. The guest list is seconds old and
 * already here, so only someone who isn't on it has to wait for the ledger.
 */
export async function judge(
  text: string,
  here: { instance: Instance; id: number },
  guests: readonly Guest[],
  reservationOf: (attendee: string) => Promise<Reservation | undefined>,
): Promise<Verdict> {
  const refuse = (message: string): Verdict => ({ ok: false, message });
  const ticket = decodeTicket(text);
  if (!ticket) return refuse("That isn’t a ShowUp ticket.");
  if (ticket.instance !== here.instance || ticket.eventId !== here.id) {
    return refuse("This ticket is for another event.");
  }
  let found: { spot: number; status: Status["tag"] } | undefined =
    guests.find((guest) => guest.address === ticket.attendee);
  if (!found) {
    try {
      const reservation = await reservationOf(ticket.attendee);
      found = reservation && { spot: reservation.spot, status: reservation.status.tag };
    } catch {
      return refuse("Can’t reach the network to check this ticket. Scan it again.");
    }
  }
  if (!found) return refuse("There’s no spot saved for this ticket.");
  const { spot, status } = found;
  switch (status) {
    case "Reserved":
      return { ok: true, guest: { address: ticket.attendee, spot, name: ticket.nickname } };
    case "CheckedIn":
      return refuse(`Spot ${spot} is already checked in.`);
    case "GaveUp":
      return refuse("This guest gave up their spot. Their deposit is already back.");
    case "Refunded":
      return refuse("This deposit was already returned, because the event was cancelled or nobody came.");
  }
}

const ATTEMPTS = 3;
const PAUSE_MS = 5_000;

/**
 * Returns deposits in the background, so the next guest never waits for the
 * last one. `isIn` asks the ledger whether a guest is already checked in.
 * `keep` hears who is still owed a deposit, without the name from their ticket.
 */
export function createDoorQueue(
  checkIn: (address: string) => Promise<unknown>,
  isIn: (address: string) => Promise<boolean>,
  keep: (owed: DoorGuest[]) => void = () => {},
) {
  let items: DoorItem[] = [];
  const listeners = new Set<() => void>();

  function set(next: DoorItem[]) {
    items = next;
    keep(items.filter((item) => item.state !== "returned").map(({ address, spot }) => ({ address, spot })));
    listeners.forEach((listener) => listener());
  }
  const update = (address: string, change: Partial<DoorItem>) =>
    set(items.map((item) => (item.address === address ? { ...item, ...change } : item)));

  async function work(address: string) {
    for (let attempt = 1; ; attempt++) {
      try {
        await checkIn(address);
        return update(address, { state: "returned" });
      } catch (error) {
        if (await isIn(address).catch(() => false)) return update(address, { state: "returned" });
        // The contract's own refusals won't change by asking again.
        const refused = !(error instanceof ActionError) && messageFor(error).kind === "known";
        if (refused || attempt === ATTEMPTS) {
          return update(address, { state: "failed", message: messageFor(error).text });
        }
        await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
      }
    }
  }

  return {
    get: () => items,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** Also how to retry someone who failed. Anyone else already here is left alone. */
    add(guest: DoorGuest) {
      const known = items.find((item) => item.address === guest.address);
      if (known && known.state !== "failed") return;
      const others = items.filter((item) => item !== known);
      set([{ ...known, ...guest, state: "returning", message: "" }, ...others]);
      void work(guest.address);
    },
  };
}
