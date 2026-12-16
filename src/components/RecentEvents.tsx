"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { type RecentEvent, recentEvents } from "@/lib/client/recent";
import { TEXT_ACTION } from "./ui";

export function RecentEvents() {
  const [events, setEvents] = useState<RecentEvent[]>([]);
  // After the first paint, because the server can't see this device's list.
  useEffect(() => void Promise.resolve().then(() => setEvents(recentEvents())), []);
  if (events.length === 0) return null;
  return (
    <section>
      <h2 className="text-lg">Opened on this device</h2>
      <ul>
        {events.map(({ instance, id, title }) => (
          <li key={`${instance}${id}`}>
            <Link className={TEXT_ACTION} href={`/e/${instance}/${id}`}>{title}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
