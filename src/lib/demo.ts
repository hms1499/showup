import type { Status } from "@/bindings/showup/types";

export interface DemoFacts {
  now: number;
  startsAt: number;
  cutoffAt: number;
  closesAt: number;
  /** How many pretend guests hold or held a spot. */
  pretend: number;
  mine: Status["tag"] | undefined;
  arrived: number;
  finished: boolean;
}
export interface DemoStep {
  id: "guests" | "save" | "give-up" | "check-in" | "close";
  state: "done" | "now" | "missed" | "later";
  until?: number;
  from?: number;
}

/** Where someone is in the demo, worked out from the event itself, so a reload loses nothing. */
export function demoSteps(facts: DemoFacts): DemoStep[] {
  const { now, startsAt, cutoffAt, closesAt, pretend, mine, arrived, finished } = facts;
  const hasGuests = pretend > 0 || mine === "Reserved";
  const steps = [
    { id: "guests", done: pretend > 0, until: startsAt },
    { id: "save", done: mine !== undefined, until: startsAt },
    { id: "give-up", done: mine === "GaveUp", until: cutoffAt },
    // Nobody can be checked in if nobody has a spot once the event has started.
    { id: "check-in", done: arrived > 0, until: closesAt, off: now >= startsAt && !hasGuests },
    { id: "close", done: finished, from: closesAt },
  ] as const;

  let found = false;
  return steps.map((step) => {
    const until = "until" in step ? step.until : undefined;
    const from = "from" in step ? step.from : undefined;
    const over = (until !== undefined && now >= until) || ("off" in step && step.off);
    const state = step.done ? "done" : over ? "missed" : found ? "later" : "now";
    if (state === "now") found = true;
    return { id: step.id, state, until, from };
  });
}

/** 134 -> "2:14" */
export function formatLeft(seconds: number): string {
  const left = Math.max(0, seconds);
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
}

/** "5 guests: 4 came, 1 didn’t". A spot given up isn’t a guest. */
export function finishedSummary(statuses: string[]): string {
  const guests = statuses.filter((s) => s !== "GaveUp");
  if (guests.length === 0) return "Nobody had a spot";
  const came = guests.filter((s) => s === "CheckedIn").length;
  return `${guests.length} ${guests.length === 1 ? "guest" : "guests"}: ${came} came, ${guests.length - came} didn’t`;
}
