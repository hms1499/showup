"use client";

import { CalendarDays, MapPin } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { rememberEvent } from "@/lib/client/recent";
import type { Instance } from "@/lib/config";
import { describe, type Phase } from "@/lib/event-view";
import { decodeTicket } from "@/lib/ticket";
import { formatWhen } from "@/lib/time";
import { useAccount } from "./Account";
import { CloseEvent } from "./CloseEvent";
import { DemoGuide } from "./DemoGuide";
import { EventLoading, EventMissing, EventOffline } from "./EventStates";
import { OrganizerPanel } from "./OrganizerPanel";
import { ReservePanel } from "./ReservePanel";
import { SeatKey, SeatMap, type SeatState } from "./SeatMap";
import { CARD, Chip, Fact, Notice } from "./ui";
import { type EventData, useEvent, useNow } from "./useEvent";

type Props = { instance: Instance; id: number };

export function EventPage({ instance, id }: Props) {
  const { me } = useAccount();
  const carried = useCarriedTicket(instance, id);
  // A link opened with "Open on my phone" shows its ticket before anyone signs in.
  const viewer = me ?? carried?.attendee;
  const { data, offline, refresh } = useEvent(instance, id, viewer);
  const title = data?.event.input.title;

  useEffect(() => {
    if (title) rememberEvent({ instance, id, title });
  }, [instance, id, title]);

  if (data === null) return <EventMissing />;
  if (!data) return offline ? <EventOffline retry={refresh} /> : <EventLoading />;
  return (
    <Loaded
      {...{ instance, id, data, offline, refresh, viewer }}
      nickname={me ? undefined : carried?.nickname}
    />
  );
}

function Loaded({
  instance, id, data, offline, refresh, viewer, nickname,
}: Props & {
  data: EventData;
  offline: boolean;
  refresh: () => void;
  viewer: string | undefined;
  nickname: string | undefined;
}) {
  const { event, config, mine, guests } = data;
  const now = useNow();
  const view = describe(event, mine, viewer, now, config);
  const { title, place, capacity, starts_at, ends_at, timezone } = event.input;
  const startsAt = Number(starts_at);
  const endsAt = Number(ends_at);

  const seats = new Map(guests.map((g) => [g.spot, g.status]));
  const next = view.canReserve ? firstFree(capacity, seats) : undefined;
  const marked = view.spot === "held" ? mine?.spot : next;
  const stateOf = (spot: number): SeatState =>
    spot === marked ? "marked" : seats.get(spot) === "CheckedIn" ? "here" : seats.has(spot) ? "taken" : "free";

  const open = view.phase === "open";
  const summary = event.cancelled
    ? "Nobody is expected"
    : open
      ? `${view.spotsLeft} of ${capacity} spots left`
      : `${event.checked_in} of ${guests.length} guests arrived`;
  const key: [SeatState, string][] = [["taken", open ? "Taken" : "Not here"], ["free", "Free"]];
  if (marked) key.unshift(["marked", view.spot === "held" ? "Your spot" : "Next spot"]);
  if (event.checked_in > 0) key.push(["here", "Arrived"]);

  const panel = (
    <div className="flex min-w-0 flex-col gap-5 self-start lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
      {view.isOrganizer && <OrganizerPanel {...{ instance, id, data, view, refresh }} />}
      <ReservePanel {...{ instance, id, data, view, now, refresh, next, nickname }} attendee={viewer} />
    </div>
  );
  const room = (
    <div className="flex min-w-0 flex-col gap-5 lg:col-start-1">
      <CloseEvent {...{ instance, id, data, view, now, refresh }} />
      <section aria-label="The room" className={`${CARD} flex flex-col gap-5`}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h2 className="text-xl">{summary}</h2>
          <SeatKey items={key} />
        </div>
        <SeatMap capacity={capacity} stateOf={stateOf} label={`Seat map. ${summary}.`} />
      </section>
    </div>
  );

  const [tone, state] =
    open && view.spotsLeft === 0 ? (["info", "Full"] as const) : (STATES[event.cancelled ? "cancelled" : view.phase]);

  return (
    <main className="page flex-1 pt-6 pb-16 lg:pt-10 lg:pb-24">
      {offline && (
        <div className="mb-6">
          <Notice tone="problem">
            <p role="status">Can’t reach the network. What you see may be out of date.</p>
          </Notice>
        </div>
      )}
      {instance === "fast" && view.isOrganizer && <DemoGuide {...{ id, data, view, now, refresh }} />}
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[auto_1fr] lg:gap-y-8">
        <div className="min-w-0">
          <h1 className="text-3xl lg:text-4xl">{title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
            <Chip tone={tone}>{state}</Chip>
            {instance === "fast" && <p className="text-sm text-soft">Demo event. Its times are shortened to minutes.</p>}
          </div>
          <ul className="mt-5 flex flex-col gap-3 lg:text-lg">
            <Fact icon={CalendarDays}>
              {formatWhen(startsAt, timezone, undefined, endsAt)}
              <LocalTime from={startsAt} until={endsAt} timezone={timezone} />
            </Fact>
            <Fact icon={MapPin}>{place}</Fact>
          </ul>
        </div>
        {panel}
        {room}
      </div>
    </main>
  );
}

const STATES: Record<Phase, ["info" | "good" | "warning" | "problem", string]> = {
  open: ["good", "Open"],
  started: ["good", "Happening now"],
  closing: ["warning", "Ended, check-in still open"],
  "needs-settling": ["info", "Ended"],
  "needs-refunds": ["info", "Ended"],
  settled: ["info", "Closed"],
  cancelled: ["problem", "Cancelled"],
};

function firstFree(capacity: number, seats: Map<number, unknown>): number | undefined {
  for (let spot = 1; spot <= capacity; spot++) if (!seats.has(spot)) return spot;
}

/** The same moment on this person's own clock, if that differs. */
function LocalTime({ from, until, timezone }: { from: number; until: number; timezone: string }) {
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const clock = (zone: string) => formatWhen(from, zone, "en").replace(/ [^ ]+$/, "");
  if (clock(here) === clock(timezone)) return null;
  return <p className="text-base text-soft">{formatWhen(from, here, undefined, until)} where you are</p>;
}

/** `#ticket=…&account=…`, as made by the ticket's "Open on my phone". */
function useCarriedTicket(instance: Instance, id: number) {
  const hash = useSyncExternalStore(
    (notify) => {
      window.addEventListener("hashchange", notify);
      return () => window.removeEventListener("hashchange", notify);
    },
    () => location.hash,
    () => "",
  );
  const params = new URLSearchParams(hash.slice(1));
  const account = params.get("account");
  useEffect(() => {
    if (account) void import("@/lib/client/passkey").then((p) => p.adoptAccountRecord(account));
  }, [account]);
  const ticket = decodeTicket(params.get("ticket") ?? "");
  return ticket?.instance === instance && ticket.eventId === id ? ticket : undefined;
}
