import type { DoorGuest } from "./door-queue";

/**
 * Check-ins from the guest list wait a moment, so a mis-tap can be undone.
 * The wait is local: once it ends the guest joins the door queue as usual.
 */
export function createPendingCheckIns(delayMs: number, commit: (guest: DoorGuest) => void) {
  const waiting = new Map<string, { guest: DoorGuest; timer: ReturnType<typeof setTimeout> }>();
  const listeners = new Set<() => void>();
  const changed = () => listeners.forEach((listener) => listener());

  function settle(address: string, doCommit: boolean) {
    const entry = waiting.get(address);
    if (!entry) return;
    clearTimeout(entry.timer);
    waiting.delete(address);
    if (doCommit) commit(entry.guest);
    changed();
  }

  return {
    start(guest: DoorGuest) {
      if (waiting.has(guest.address)) return;
      waiting.set(guest.address, { guest, timer: setTimeout(() => settle(guest.address, true), delayMs) });
      changed();
    },
    undo: (address: string) => settle(address, false),
    /** A scan already checked this guest in. */
    drop: (address: string) => settle(address, false),
    flush() {
      for (const address of [...waiting.keys()]) settle(address, true);
    },
    size: () => waiting.size,
    has: (address: string) => waiting.has(address),
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

export type PendingCheckIns = ReturnType<typeof createPendingCheckIns>;
