import type { Instance } from "../config";
import { type DoorKey, doorKeyFromSecret } from "../door";

const slot = (publicKey: Uint8Array) =>
  `showup:door:${Array.from(publicKey, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;

/** Throws when the browser blocks storage: a door key that isn't saved is lost. */
export function saveDoorKey(key: DoorKey): void {
  localStorage.setItem(slot(key.publicKey), key.secret);
}

/** Null if this device never had the key, or the organizer has replaced it. */
export function loadDoorKey(onChainKey: Uint8Array): DoorKey | null {
  try {
    return doorKeyFromSecret(localStorage.getItem(slot(onChainKey)) ?? "");
  } catch {
    return null;
  }
}

/** Lets a helper check people in. The key sits after the #, which browsers never send. */
export function doorLink(origin: string, instance: Instance, eventId: number, key: DoorKey): string {
  return `${origin}/door/${instance}/${eventId}#key=${key.secret}`;
}

/** Move the key from an opened door link into storage, out of sight and history. */
export function takeDoorKeyFromLink(
  address: Pick<URL, "hash" | "pathname">,
  history: Pick<History, "replaceState" | "state">,
): void {
  const key = doorKeyFromSecret(new URLSearchParams(address.hash.slice(1)).get("key") ?? "");
  if (!key) return;
  saveDoorKey(key);
  history.replaceState(history.state, "", address.pathname);
}
