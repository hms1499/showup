import type { Instance } from "../config";

export interface RecentEvent {
  instance: Instance;
  id: number;
  title: string;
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

export function rememberEvent(event: RecentEvent): void {
  const others = recentEvents().filter((e) => e.instance !== event.instance || e.id !== event.id);
  try {
    localStorage.setItem(KEY, JSON.stringify([event, ...others].slice(0, 10)));
  } catch {
    // Storage can be blocked or full. The link still works.
  }
}
