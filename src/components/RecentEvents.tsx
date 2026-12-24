"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { type RecentEvent, recentEvents } from "@/lib/client/recent";
import { CARD } from "./ui";

/** `except` holds `live12`, `fast7`: events the page lists already. */
export function RecentEvents({ except, card = false }: { except?: ReadonlySet<string>; card?: boolean }) {
  const [recent, setEvents] = useState<RecentEvent[]>([]);
  // After the first paint, because the server can't see this device's list.
  useEffect(() => void Promise.resolve().then(() => setEvents(recentEvents())), []);
  const events = recent.filter(({ instance, id }) => !except?.has(`${instance}${id}`));
  if (events.length === 0) return null;
  const list = (
    <>
      <h2 className="text-card">Opened on this device</h2>
      <ul className="mt-3 grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {events.map(({ instance, id, title }) => (
          <li key={`${instance}${id}`}>
            <Link
              className="-mx-3 flex min-h-12 items-center justify-between gap-3 rounded-control px-3 font-semibold transition-colors hover:bg-canvas active:bg-canvas"
              href={`/e/${instance}/${id}`}
            >
              <span className="truncate">{title}</span>
              <ChevronRight aria-hidden className="size-5 shrink-0 text-soft" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
  if (card) return <section className={`${CARD} mb-8`}>{list}</section>;
  return (
    <section className="border-b border-line bg-white">
      <div className="page py-8">{list}</div>
    </section>
  );
}
