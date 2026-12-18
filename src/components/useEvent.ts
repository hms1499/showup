import { useCallback, useEffect, useState } from "react";
import { createEventReader, type EventData } from "@/lib/client/event-reader";
import { showup } from "@/lib/client/showup";
import type { Instance } from "@/lib/config";

export type { EventData };

/** The event as the ledger has it, read again every few seconds while visible. */
export function useEvent(instance: Instance, id: number, viewer: string | undefined) {
  // Null: no such event. Undefined: not loaded yet.
  const [data, setData] = useState<EventData | null>();
  const [offline, setOffline] = useState(false);
  const [reads, setReads] = useState(0);

  useEffect(() => {
    // An answer for someone else, or for another event, must not show up here.
    let current = true;
    const look = createEventReader(
      showup(instance), id, viewer,
      (next) => {
        if (!current) return;
        setData(next);
        setOffline(false);
      },
      () => current && setOffline(true),
    );
    const read = () => void (document.visibilityState === "visible" && look());
    void look();
    const timer = setInterval(read, instance === "fast" ? 5_000 : 10_000);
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
