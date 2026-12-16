import { StrKey } from "@stellar/stellar-sdk";
import type { Instance } from "./config";

export interface Ticket {
  instance: Instance;
  eventId: number;
  attendee: string;
  /** Lives only in the QR code; never sent anywhere. */
  nickname?: string;
}

export const MAX_NICKNAME = 40;
const FORMAT = /^showup:1:(live|fast):(\d{1,10}):([A-Z2-7]{56})(?::(.+))?$/su;

export function encodeTicket({ instance, eventId, attendee, nickname }: Ticket): string {
  const ticket = `showup:1:${instance}:${eventId}:${attendee}`;
  return nickname ? `${ticket}:${nickname}` : ticket;
}

/** Null for anything that isn't one of our tickets. */
export function decodeTicket(text: string): Ticket | null {
  const match = FORMAT.exec(text.trim());
  if (!match) return null;
  const [, instance, id, attendee, nickname] = match;
  const eventId = Number(id);
  const valid = StrKey.isValidContract(attendee) || StrKey.isValidEd25519PublicKey(attendee);
  if (!valid || eventId > 0xffff_ffff) return null;
  return {
    instance: instance as Instance,
    eventId,
    attendee,
    ...(nickname && { nickname: nickname.slice(0, MAX_NICKNAME) }),
  };
}
