import type { Event } from "@/bindings/showup/types";
import type { describe } from "./event-view";
import { formatDollars } from "./money";

/** The parts of running an event, in order. */
export const ORGANIZER_STEPS = ["Share", "Check in", "Close"];

/**
 * Which of `ORGANIZER_STEPS` an event is at, what its organizer does now and what comes next.
 * Past the last one there is nothing left to say, and a cancelled event has no steps.
 */
export function organizerSteps({ event, view, fund, doorsAt, startsAt, closesAt }: {
  event: Event;
  view: Pick<ReturnType<typeof describe>, "phase" | "canCheckIn" | "spotsLeft">;
  fund: string;
  /** When each comes, in words. */
  doorsAt: string;
  startsAt: string;
  closesAt: string;
}): { step: 0 | 1 | 2 | 3; now?: string; next?: string } | undefined {
  const { held, checked_in: came } = event;
  const { phase } = view;
  if (event.cancelled) return undefined;
  if (phase === "settled") return { step: 3 };

  if (phase === "needs-settling" || phase === "needs-refunds") {
    const total = formatDollars(event.input.deposit * BigInt(held));
    return {
      step: 2,
      now: phase === "needs-refunds"
        ? "Return the deposits. Nobody was checked in, so everyone gets their money back."
        : `Close the event. ${held === 1 ? "1 guest wasn’t" : `${held} guests weren’t`} checked in, so their ${total} goes to ${fund}.`,
      next: "Nothing. This is the last step.",
    };
  }

  const open = phase === "open";
  const full = view.spotsLeft === 0;
  if (open && !view.canCheckIn) {
    return {
      step: 0,
      now: full
        ? "Every spot is taken. There’s nothing to do until check-in opens."
        : `Share the link. Guests can save a spot until the event starts, ${startsAt}.`,
      next: `Check-in opens ${doorsAt}.`,
    };
  }

  // With nothing held when check-in closes, nobody has to close the event.
  const closing = `Check-in closes ${closesAt}.`;
  const next = held > 0
    ? `${closing} Then come back to close the event.`
    : open ? closing : came > 0 ? "Nothing. Every deposit is back with its guest." : "Nothing. There are no deposits to return.";
  if (phase === "closing") {
    return {
      step: 1,
      now: held > 0
        ? "The event has ended. You can still check in someone who was there."
        : came > 0 ? "The event has ended, and everyone has arrived." : "The event has ended. Nobody saved a spot.",
      next,
    };
  }
  const guests = held > 0
    ? "Check in your guests."
    : came > 0 ? (open && !full ? "Everyone so far has arrived." : "Everyone has arrived.") : open ? "Nobody has saved a spot yet." : "Nobody saved a spot.";
  const link = !open
    ? "Sign-ups closed when the event started, so there’s no link to share anymore."
    : full ? "Every spot is taken." : `You can still share the link until the event starts, ${startsAt}.`;
  return { step: 1, now: `${guests} ${link}`, next };
}
