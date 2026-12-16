import type { Reservation } from "@/bindings/showup/types";
import type { Instance } from "../config";
import { ActionError, messageFor } from "../errors";
import { decodeTicket } from "../ticket";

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

/** Decide about a scanned or pasted ticket, from what the ledger says right now. */
export async function judge(
  text: string,
  here: { instance: Instance; id: number },
  reservationOf: (attendee: string) => Promise<Reservation | undefined>,
): Promise<Verdict> {
  const refuse = (message: string): Verdict => ({ ok: false, message });
  const ticket = decodeTicket(text);
  if (!ticket) return refuse("That isn’t a ShowUp ticket.");
  if (ticket.instance !== here.instance || ticket.eventId !== here.id) {
    return refuse("This ticket is for another event.");
  }
  let reservation;
  try {
    reservation = await reservationOf(ticket.attendee);
  } catch {
    return refuse("Can’t reach the network to check this ticket. Scan it again.");
  }
  if (!reservation) return refuse("There’s no spot saved for this ticket.");
  const { spot, status } = reservation;
  switch (status.tag) {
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
 */
export function createDoorQueue(
  checkIn: (address: string) => Promise<unknown>,
  isIn: (address: string) => Promise<boolean>,
) {
  let items: DoorItem[] = [];
  const listeners = new Set<() => void>();

  function update(address: string, change: Partial<DoorItem>) {
    items = items.map((item) => (item.address === address ? { ...item, ...change } : item));
    listeners.forEach((listener) => listener());
  }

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
      items = [{ ...known, ...guest, state: "returning", message: "" }, ...others];
      listeners.forEach((listener) => listener());
      void work(guest.address);
    },
  };
}
