"use client";

import { useEffect, useSyncExternalStore } from "react";
import { rememberEvent } from "@/lib/client/recent";
import type { Instance } from "@/lib/config";
import { describe } from "@/lib/event-view";
import { decodeTicket } from "@/lib/ticket";
import { formatWhen } from "@/lib/time";
import { useAccount } from "./Account";
import { CloseEvent } from "./CloseEvent";
import { DemoGuide } from "./DemoGuide";
import { EventLoading, EventMissing, EventOffline } from "./EventStates";
import { OrganizerPanel } from "./OrganizerPanel";
import { ReservePanel } from "./ReservePanel";
import { SeatKey, SeatMap, type SeatState } from "./SeatMap";
import { Notice } from "./ui";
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
  const { title, place, capacity, starts_at, timezone } = event.input;
  const startsAt = Number(starts_at);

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
    <div
      key="panel"
      className="flex flex-col gap-6 self-start lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1"
    >
      {view.isOrganizer && <OrganizerPanel {...{ instance, id, data, view, refresh }} />}
      <ReservePanel {...{ instance, id, data, view, now, refresh, next, nickname }} attendee={viewer} />
    </div>
  );
  const room = (
    <section key="room" aria-label="The room" className="flex min-w-0 flex-col gap-4 lg:col-start-1">
      <SeatMap capacity={capacity} stateOf={stateOf} label={`Seat map. ${summary}.`} />
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <strong>{summary}</strong>
        <SeatKey items={key} />
      </div>
      <CloseEvent {...{ instance, id, data, view, now, refresh }} />
    </section>
  );

  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-6xl px-5 empty:hidden">
        {instance === "fast" && view.isOrganizer && <DemoGuide {...{ id, data, view, now, refresh }} />}
        {instance === "fast" && !view.isOrganizer && (
          <p className="mb-3 text-sm font-semibold">Demo event. Its times are shortened to minutes.</p>
        )}
        {offline && (
          <Notice tone="problem">
            <p role="status">Can’t reach the network. What you see may be out of date.</p>
          </Notice>
        )}
      </div>
      <div className="mx-auto grid w-full max-w-6xl lg:grid-rows-[auto_1fr] gap-x-16 gap-y-6 px-5 pt-2 pb-5 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-y-9 lg:pt-8 lg:pb-16">
        <div className="min-w-0">
          <h1 className="text-2xl lg:text-4xl">{title}</h1>
          <p className="mt-3 [overflow-wrap:anywhere] lg:mt-5 lg:text-lg">
            {formatWhen(startsAt, timezone)}
            <br />
            <LocalTime at={startsAt} timezone={timezone} />
            {place}
          </p>
        </div>
        {/* On a phone a ticket comes first; otherwise the room does. Keys keep the panel's state. */}
        {view.spot === "held" || view.isOrganizer ? [panel, room] : [room, panel]}
      </div>
    </main>
  );
}

function firstFree(capacity: number, seats: Map<number, unknown>): number | undefined {
  for (let spot = 1; spot <= capacity; spot++) if (!seats.has(spot)) return spot;
}

/** The same moment on this person's own clock, if that differs. */
function LocalTime({ at, timezone }: { at: number; timezone: string }) {
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const clock = (zone: string) => formatWhen(at, zone, "en").replace(/ [^ ]+$/, "");
  return clock(here) === clock(timezone) ? null : <>{formatWhen(at, here)} where you are<br /></>;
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
