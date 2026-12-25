import type { Config, Event, Reservation } from "@/bindings/showup/types";

export type Phase =
  | "open"
  | "started"
  | "closing"
  | "needs-settling"
  | "settled"
  | "needs-refunds"
  | "cancelled";
export type Spot = "none" | "held" | "returned" | "missed";
export type Timings = Pick<Config, "cutoff_secs" | "grace_secs">;

export const DOORS_OPEN_EARLY_SECS = 7_200;

/** The last second in which guests can still be checked in. */
export function graceEnds(event: Event, cfg: Timings): number {
  return Number(event.input.ends_at + cfg.grace_secs);
}

/** The last second in which a spot can still be given up. */
export function cutoffAt(event: Event, cfg: Timings): number {
  return Number(event.input.starts_at - cfg.cutoff_secs);
}

/** The address to open, if a place is nothing but one. Anyone can write a place, so only plain https counts. */
export function linkTo(place: string): string | undefined {
  return /^https:\/\/[^\s@]+$/i.test(place) && URL.canParse(place) ? place : undefined;
}

/** What the contract would allow right now, in terms a page can show. */
export function describe(
  event: Event,
  mine: Reservation | undefined,
  me: string | undefined,
  now: number,
  cfg: Timings,
) {
  const phase = phaseOf(event, now, cfg);
  const status = mine?.status.tag;
  const reserved = status === "Reserved";
  const startsAt = Number(event.input.starts_at);
  const until = graceEnds(event, cfg);
  const spotsLeft = event.input.capacity - event.held - event.checked_in;

  let spot: Spot = "none";
  if (reserved) {
    const lost = phase === "needs-settling" || phase === "settled";
    spot = lost ? "missed" : "held";
  } else if (status) {
    spot = "returned";
  }

  return {
    phase,
    isOrganizer: me === event.organizer,
    spot,
    canReserve: phase === "open" && spotsLeft > 0 && !reserved && status !== "CheckedIn",
    canGiveUp: reserved && !event.cancelled && now <= cutoffAt(event, cfg),
    canCancel: !event.cancelled && now <= until,
    canCheckIn: !event.cancelled && now >= startsAt - DOORS_OPEN_EARLY_SECS && now <= until,
    spotsLeft,
    forfeitsAt: reserved && !event.cancelled && event.checked_in > 0 ? until : null,
  };
}

function phaseOf(event: Event, now: number, cfg: Timings): Phase {
  if (event.cancelled) return event.held > 0 ? "needs-refunds" : "cancelled";
  if (now < Number(event.input.starts_at)) return "open";
  if (now < Number(event.input.ends_at)) return "started";
  if (now <= graceEnds(event, cfg)) return "closing";
  if (event.held === 0) return "settled";
  return event.checked_in > 0 ? "needs-settling" : "needs-refunds";
}
