import type { Instance } from "../config";

export interface RecentEvent {
  instance: Instance;
  id: number;
  title: string;
  /** None of these in lists saved before 25 December 2026. */
  place?: string;
  timezone?: string;
  startsAt?: number;
  endsAt?: number;
}

const KEY = "showup:recent";

/** Events opened on this device, newest first. The list never leaves it. */
export function recentEvents(): RecentEvent[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

/** Someone who signs out may be leaving a computer that others use. */
export function forgetRecent(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Blocked storage holds nothing to forget.
  }
}

export function rememberEvent(event: RecentEvent): void {
  const others = recentEvents().filter((e) => e.instance !== event.instance || e.id !== event.id);
  try {
    localStorage.setItem(KEY, JSON.stringify([event, ...others].slice(0, 10)));
  } catch {
    // Storage can be blocked or full. The link still works.
  }
}
