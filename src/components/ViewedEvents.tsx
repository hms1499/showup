"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { type RecentEvent, recentEvents } from "@/lib/client/recent";
import { dayOf, formatWhen } from "@/lib/time";
import { useNow } from "./useEvent";

/** What this browser has opened. Read after the first paint, because the server can't see it, and again once someone signs in or out. */
export function useViewed(me: string | null | undefined): RecentEvent[] {
  const [viewed, setViewed] = useState<RecentEvent[]>([]);
  useEffect(() => void Promise.resolve().then(() => setViewed(recentEvents())), [me]);
  return viewed;
}

/** Events someone only looked at, those that are over last. */
export function ViewedEvents({ events, signedIn }: { events: RecentEvent[]; signedIn: boolean }) {
  const now = useNow();
  const isOver = ({ endsAt }: RecentEvent) => endsAt !== undefined && endsAt < now;
  return (
    <section aria-labelledby="viewed-title">
      <h2 id="viewed-title" className="text-card">Events you looked at</h2>
      <p className="mt-1 max-w-prose text-soft">
        You opened these links in this browser.{" "}
        {signedIn ? "The list stays here, and signing out clears it." : "Sign in to see where you have a spot."}
      </p>
      <ul aria-labelledby="viewed-title" className="mt-4 divide-y divide-line overflow-hidden rounded-card bg-white ring-1 ring-line">
        {events.toSorted((a, b) => Number(isOver(a)) - Number(isOver(b))).map((event) => (
          <Row key={`${event.instance}${event.id}`} event={event} over={isOver(event)} />
        ))}
      </ul>
    </section>
  );
}

function Row({ event: { instance, id, title, place, startsAt, timezone = "UTC" }, over }: { event: RecentEvent; over: boolean }) {
  const date = startsAt === undefined ? undefined : dayOf(startsAt, timezone);
  return (
    <li>
      <Link
        href={`/e/${instance}/${id}`}
        className="grid min-h-14 grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 transition-colors -outline-offset-3 hover:bg-canvas active:bg-canvas"
      >
        <span className="text-soft tabular-nums">{date && `${date.day} ${date.month}`}</span>
        <span className="min-w-0">
          <span className="block font-semibold [overflow-wrap:anywhere]">{title}</span>
          {startsAt !== undefined && (
            <span className="block truncate text-sm text-soft">{formatWhen(startsAt, timezone, undefined, undefined, {})} · {place}</span>
          )}
        </span>
        <span className="flex items-center gap-2 text-sm text-soft">
          {[instance === "fast" && "Demo", over && "Over"].filter(Boolean).join(" · ")}
          <ChevronRight aria-hidden className="size-5 shrink-0" />
        </span>
      </Link>
    </li>
  );
}
