import type { Config } from "@/bindings/showup/types";
import type { YourEvent } from "./client/organized";
import { describe } from "./event-view";

export interface Listed extends YourEvent {
  view: ReturnType<typeof describe>;
  /** Deposits are still in the contract and this person should move them on. */
  needs?: "Needs closing" | "Deposits to return" | "Deposit due back";
}

/** What waits for this person, longest first. What is coming or on now, soonest first. The rest, latest first. */
export function arrange(events: YourEvent[], me: string, configs: Record<string, Config>, now: number) {
  const lists: Record<"needs" | "upcoming" | "past", Listed[]> = { needs: [], upcoming: [], past: [] };
  for (const found of events) {
    const view = describe(found.event, found.mine, me, now, configs[found.instance]);
    const needs = needsOf(view);
    const ahead = view.phase === "open" || view.phase === "started" || view.phase === "closing";
    lists[needs ? "needs" : ahead ? "upcoming" : "past"].push({ ...found, view, needs });
  }
  const start = ({ event }: Listed) => Number(event.input.starts_at);
  lists.needs.sort((a, b) => start(a) - start(b));
  lists.upcoming.sort((a, b) => start(a) - start(b));
  lists.past.sort((a, b) => start(b) - start(a));
  return lists;
}

function needsOf({ phase, isOrganizer, spot }: Listed["view"]): Listed["needs"] {
  if (isOrganizer && phase === "needs-settling") return "Needs closing";
  if (isOrganizer && phase === "needs-refunds") return "Deposits to return";
  if (phase === "needs-refunds" && spot === "held") return "Deposit due back";
}

/** Items under the headings `labelOf` gives them, both in the order they came. */
export function groupBy<T>(items: T[], labelOf: (item: T) => string): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(labelOf(item), [...(groups.get(labelOf(item)) ?? []), item]);
  return [...groups];
}
