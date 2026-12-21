import { Address, hash, Keypair } from "@stellar/stellar-sdk";
import { CONFIG } from "./config";

/** Signs check-ins for one event. It can only send deposits back to guests. */
export interface DoorKey {
  publicKey: Uint8Array;
  secret: string;
}

export function createDoorKey(): DoorKey {
  return describeKey(Keypair.random());
}

export function doorKeyFromSecret(secret: string): DoorKey | null {
  try {
    return describeKey(Keypair.fromSecret(secret));
  } catch {
    return null;
  }
}

function describeKey(pair: Keypair): DoorKey {
  return { publicKey: new Uint8Array(pair.rawPublicKey()), secret: pair.secret() };
}

/** The same bytes as `door_message` in the contract. */
export function doorMessage(contractId: string, eventId: number, attendee: string): Uint8Array {
  const id = new Uint8Array(4);
  new DataView(id.buffer).setUint32(0, eventId);
  const text = new TextEncoder();
  const parts = [
    text.encode("ShowUp door v1"),
    hash(text.encode(CONFIG.networkPassphrase)),
    new Address(contractId).toScVal().toXdr(),
    id,
    new Address(attendee).toScVal().toXdr(),
  ];
  return new Uint8Array(parts.flatMap((part) => [...part]));
}

export function signDoor(
  key: DoorKey,
  contractId: string,
  eventId: number,
  attendee: string,
): Uint8Array {
  return Keypair.fromSecret(key.secret).sign(doorMessage(contractId, eventId, attendee));
}

/** The count of deposits on their way back. Empty at zero, so the status region stays silent. */
export function returningLabel(count: number): string {
  return count === 0 ? "" : `Returning ${count} ${count === 1 ? "deposit" : "deposits"}`;
}
