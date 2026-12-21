"use client";

import { CalendarPlus, MapPin } from "lucide-react";
import { type ReactNode, Suspense, use, useEffect, useSyncExternalStore } from "react";
import { rememberEvent } from "@/lib/client/recent";
import type { Instance } from "@/lib/config";
import { describe, linkTo, type Phase } from "@/lib/event-view";
import { decodeTicket } from "@/lib/ticket";
import { formatDollars } from "@/lib/money";
import { planRoom } from "@/lib/room";
import { dayOf, formatHere, formatWhen } from "@/lib/time";
import { useAccount } from "./Account";
import { CloseEvent } from "./CloseEvent";
import { DemoGuide } from "./DemoGuide";
import { EVENT_GRID, type EventCard, EventLoading, EventMissing, EventOffline } from "./EventStates";
import { OrganizerPanel } from "./OrganizerPanel";
import { ReservePanel } from "./ReservePanel";
import { Room, RoomKey, type SeatState } from "./Room";
import { toIcs, icsFileName } from "@/lib/calendar";
import { Chip, Notice, TEXT_ACTION } from "./ui";
import { type EventData, useEvent, useNow } from "./useEvent";

type Props = { instance: Instance; id: number };
/** What the server knows about the event, for while the ledger is being read. */
type Card = Promise<EventCard | null>;

export function EventPage({ instance, id, card }: Props & { card: Card }) {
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
  if (!data && offline) return <EventOffline retry={refresh} />;
  if (!data) return <Suspense fallback={<EventLoading />}><Early card={card} /></Suspense>;
  return (
    <Loaded
      {...{ instance, id, data, offline, refresh, viewer }}
      nickname={me ? undefined : carried?.nickname}
    />
  );
}

function Early({ card }: { card: Card }) {
  return <EventLoading card={use(card)} />;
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
    spot === marked ? "marked" : spot === mine?.spot && mine.status.tag === "CheckedIn" ? "arrived" : seats.get(spot) === "CheckedIn" ? "here" : seats.has(spot) ? "taken" : "free";

  const open = view.phase === "open";
  const big = Boolean(mine) || view.isOrganizer || !view.canReserve;
  const summary = event.cancelled
    ? "Nobody is expected"
    : open
      ? `${view.spotsLeft} of ${capacity} spots left`
      : `${event.checked_in} of ${guests.length} guests arrived`;
  const key: [SeatState, string][] = [["taken", open ? "Taken" : "Not here"], ["free", "Free"]];
  if (marked) key.unshift(["marked", view.spot === "held" ? "Your spot" : "Next spot"]);
  if (event.checked_in > 0) key.push(["here", "Arrived"]);
  if (mine?.status.tag === "CheckedIn") key.unshift(["arrived", "You, checked in"]);

  const [tone, state] =
    open && view.spotsLeft === 0 ? (["info", "Full"] as const) : (STATES[event.cancelled ? "cancelled" : view.phase]);

  const facts = (
    <ul key="facts" className="flex flex-col gap-3 lg:gap-4">
      <Where mark={<Day unix={startsAt} timezone={timezone} />}>
        {formatWhen(startsAt, timezone, undefined, endsAt)}
        <LocalTime from={startsAt} until={endsAt} timezone={timezone} />
        {(view.phase === "open" || view.phase === "started") && (
          <button
            type="button"
            className={`${TEXT_ACTION} mt-1 block`}
            onClick={() => {
              const ics = toIcs({ title, place, startsAt, endsAt, url: `${location.origin}/e/${instance}/${id}` });
              const href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
              const a = Object.assign(document.createElement("a"), { href, download: icsFileName(title) });
              a.click();
              setTimeout(() => URL.revokeObjectURL(href), 1000);
            }}
          >
            <CalendarPlus aria-hidden className="mr-1.5 inline size-4 align-[-2px]" />
            Add to calendar
          </button>
        )}
      </Where>
      <Where mark={<MapPin className="size-5" />}>
        {linkTo(place) ? (
          <a
            className="inline-flex min-h-11 items-center text-chair underline underline-offset-4 hover:no-underline"
            href={linkTo(place)}
            target="_blank"
            rel="noreferrer nofollow"
          >
            {place}
          </a>
        ) : place}
      </Where>
    </ul>
  );
  const cards = [
    <CloseEvent key="close" {...{ instance, id, data, view, now, refresh }} />,
    view.isOrganizer && <OrganizerPanel key="organizer" {...{ instance, id, data, view, refresh }} />,
    <ReservePanel key="spot" {...{ instance, id, data, view, now, refresh, next, nickname }} attendee={viewer} />,
  ];

  return (
    <main data-page-room={planRoom(title, capacity).color} className="page flex-1 pt-2 pb-16 lg:pt-5 lg:pb-22">
      <div role="status" className="mb-6 empty:sr-only">
        {offline && <Notice tone="problem">Can’t reach the network. What you see may be out of date.</Notice>}
      </div>
      {instance === "fast" && view.isOrganizer && <DemoGuide {...{ id, data, view, now, refresh }} />}
      <div className={EVENT_GRID}>
        <div className="min-w-0 md:col-start-2 md:row-start-1">
          <h1 className="text-3xl lg:text-4xl">{title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <Chip tone={tone}>{state}</Chip>
            {instance === "fast" && <p className="text-sm text-soft">Demo event, shortened to minutes</p>}
          </div>
        </div>
        {/* On a phone the room is small, after the name, so a guest sees what to do. With a ticket, an event to look after, or nothing to do it is large and last. */}
        <section
          aria-label="The room"
          className={`min-w-0 self-start md:sticky md:top-6 md:col-start-1 md:row-span-2 md:row-start-1 ${big ? "max-md:order-last" : "max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-5"}`}
        >
          <div className={`@container rounded-card shadow-room ${big ? "" : "max-md:w-24 max-md:shrink-0"}`}>
            <Room {...{ title, capacity, stateOf }} label={`Seat map. ${summary}.`} />
          </div>
          <div className={big ? "mt-5" : "min-w-0 flex-1 basis-32 md:mt-5"}>
            <h2 className="text-lg font-semibold tracking-tight">{summary}</h2>
            <div className="mt-2"><RoomKey items={key} /></div>
          </div>
        </section>
        <div className="flex min-w-0 flex-col gap-4 md:col-start-2 md:row-start-2 lg:gap-7">
          {/* At the door the ticket is what counts, and before a spot is saved the button is. The keys let them move up without starting over. */}
          {view.spot === "held" || view.canReserve ? [...cards, facts] : [facts, ...cards]}
          {(open || view.phase === "started" || view.phase === "closing") && (
            <Outcomes money={formatDollars(event.input.deposit)} fund={config.funds[event.input.fund]?.name ?? "the event’s fund"} />
          )}
        </div>
      </div>
    </main>
  );
}

/** Every way a guest's deposit can go, in plain sight. */
function Outcomes({ money, fund }: { money: string; fund: string }) {
  const rows = [
    ["You show up", "Back to you at the door, within seconds"],
    ["You give up the spot in time", "Back to you"],
    ["The event is cancelled", "Back to you"],
    ["Nobody at all is checked in", "Back to you"],
    ["You don’t come", `To ${fund}`],
  ];
  return (
    <section>
      <h2 className="border-b border-line pb-2.5 text-base font-semibold tracking-normal text-soft">Where a {money} deposit goes</h2>
      <dl>
        {rows.map(([when, where]) => (
          <div key={when} className="grid gap-x-5 border-b border-line py-2.5 sm:grid-cols-2">
            <dt className="font-semibold">{when}</dt>
            <dd className="text-soft">{where}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Where({ mark, children }: { mark: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3.5">
      <span aria-hidden className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-control bg-white text-soft ring-1 ring-line">
        {mark}
      </span>
      <div className="min-w-0 font-semibold [overflow-wrap:anywhere]">{children}</div>
    </li>
  );
}

function Day({ unix, timezone }: { unix: number; timezone: string }) {
  const { month, day } = dayOf(unix, timezone);
  return (
    <span className="flex size-full flex-col text-center leading-none">
      <span className="bg-line py-1 text-sm leading-none font-semibold text-chair">{month}</span>
      <span className="m-auto text-lg font-semibold text-ink">{day}</span>
    </span>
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
  return <p className="text-sm font-normal text-soft">{formatHere(from, until, here, timezone)} where you are</p>;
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
