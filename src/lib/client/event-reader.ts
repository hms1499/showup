import type { Config, Event, Reservation } from "@/bindings/showup/types";
import type { Guest, showup } from "./showup";

export interface EventData {
  event: Event;
  config: Config;
  mine: Reservation | undefined;
  guests: Guest[];
  /** Who `mine` belongs to. */
  viewer: string | undefined;
}
type Api = Pick<ReturnType<typeof showup>, "event" | "config" | "reservation" | "attendees">;

/** Every sixth look takes the whole guest list, in case a spot changed hands between two looks. */
const FULL_EVERY = 6;

/**
 * Reads one event again and again. A room full of open tickets shares one
 * address, so the guest list, up to four calls, is read only when it changed.
 */
export function createEventReader(
  api: Api,
  id: number,
  viewer: string | undefined,
  show: (data: EventData | null) => void,
  fail: () => void,
) {
  let started = 0;
  let shown = 0;
  let last: EventData | null = null;

  async function load(whole: boolean): Promise<EventData | null> {
    const [event, config, mine] = await Promise.all([
      api.event(id),
      api.config(),
      viewer ? api.reservation(id, viewer) : undefined,
    ]);
    if (!event) return null;
    const same = !whole && last && last.event.held === event.held && last.event.checked_in === event.checked_in;
    const guests = same ? last!.guests : await api.attendees(id, event.input.capacity);
    return { event, config, mine, viewer, guests };
  }

  return async function read(): Promise<void> {
    const turn = ++started;
    // A slow answer must not overwrite a newer one.
    const isNews = () => turn > shown && Boolean((shown = turn));
    try {
      const data = await load(turn % FULL_EVERY === 1);
      if (isNews()) show((last = data));
    } catch {
      if (isNews()) fail();
    }
  };
}
