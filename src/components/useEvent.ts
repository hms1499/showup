import { useCallback, useEffect, useState } from "react";
import type { Config, Event, Reservation } from "@/bindings/showup/types";
import { type Guest, showup } from "@/lib/client/showup";
import type { Instance } from "@/lib/config";

export interface EventData {
  event: Event;
  config: Config;
  mine: Reservation | undefined;
  guests: Guest[];
  /** Who `mine` belongs to. */
  viewer: string | undefined;
}

async function load(instance: Instance, id: number, viewer?: string): Promise<EventData | null> {
  const api = showup(instance);
  const [event, config, mine] = await Promise.all([
    api.event(id),
    api.config(),
    viewer ? api.reservation(id, viewer) : undefined,
  ]);
  if (!event) return null;
  return { event, config, mine, viewer, guests: await api.attendees(id, event.input.capacity) };
}

/** The event as the ledger has it, read again every few seconds while visible. */
export function useEvent(instance: Instance, id: number, viewer: string | undefined) {
  // Null: no such event. Undefined: not loaded yet.
  const [data, setData] = useState<EventData | null>();
  const [offline, setOffline] = useState(false);
  const [reads, setReads] = useState(0);

  useEffect(() => {
    // A slow answer must not overwrite a newer one, or one for someone else.
    let current = true;
    const read = () =>
      load(instance, id, viewer).then(
        (next) => {
          if (!current) return;
          setData(next);
          setOffline(false);
        },
        () => current && setOffline(true),
      );
    void read();
    const timer = setInterval(
      () => document.visibilityState === "visible" && void read(),
      instance === "fast" ? 5_000 : 10_000,
    );
    document.addEventListener("visibilitychange", read);
    return () => {
      current = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", read);
    };
  }, [instance, id, viewer, reads]);

  return { data, offline, refresh: useCallback(() => setReads((n) => n + 1), []) };
}

/** Seconds since 1970, ticking. */
export function useNow(): number {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const timer = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
