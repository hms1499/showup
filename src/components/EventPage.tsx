"use client";

import { MapPin } from "lucide-react";
import { type ReactNode, Suspense, use, useEffect, useSyncExternalStore } from "react";
import type { Fund } from "@/bindings/showup/types";
import { rememberEvent } from "@/lib/client/recent";
import { contractIdFor, type Instance } from "@/lib/config";
import { cutoffAt, describe, linkTo, type Phase } from "@/lib/event-view";
import { decodeTicket } from "@/lib/ticket";
import { formatDollars } from "@/lib/money";
import { dayOf, formatWhen } from "@/lib/time";
import { useAccount } from "./Account";
import { AddToCalendar } from "./AddToCalendar";
import { CloseEvent } from "./CloseEvent";
import { DemoGuide } from "./DemoGuide";
import { EVENT_GRID, type EventCard, EventLoading, EventMissing, EventOffline } from "./EventStates";
import { OrganizerPanel } from "./OrganizerPanel";
import { Proof } from "./Proof";
import { ReservePanel } from "./ReservePanel";
import { Room, RoomKey, type SeatState } from "./Room";
import { Chip, Fold, LocalTime, Notice } from "./ui";
import { type EventData, useEvent, useNow } from "./useEvent";

type Props = { instance: Instance; id: number };
/** What the server knows about the event, for while the ledger is being read. */
type Card = Promise<EventCard | null>;

export function EventPage({ instance, id, card }: Props & { card: Card }) {
  const { me } = useAccount();
  const carried = useCarriedTicket(instance, id);
  // A link opened with "Open on my phone" shows its ticket before anyone signs in.
  // It also wins over another account signed in there: whoever sent it wants to see that ticket.
  const viewer = carried?.attendee ?? me ?? undefined;
  const { data, offline, refresh } = useEvent(instance, id, viewer);
  const { title, place, timezone, starts_at, ends_at } = data?.event.input ?? {};
  const startsAt = Number(starts_at);
  const endsAt = Number(ends_at);

  // Plain values, so a new look at the ledger doesn't bring back a list that signing out has cleared.
  useEffect(() => {
    if (title) rememberEvent({ instance, id, title, place, timezone, startsAt, endsAt });
  }, [instance, id, title, place, timezone, startsAt, endsAt]);

  if (data === null) return <EventMissing />;
  if (!data && offline) return <EventOffline retry={refresh} />;
  if (!data) return <Suspense fallback={<EventLoading />}><Early card={card} /></Suspense>;
  return (
    <Loaded
      {...{ instance, id, data, offline, refresh, viewer }}
      nickname={viewer === me ? undefined : carried?.nickname}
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
    spot === marked ? "marked" : event.cancelled ? "free" : spot === mine?.spot && mine.status.tag === "CheckedIn" ? "arrived" : seats.get(spot) === "CheckedIn" ? "here" : seats.has(spot) ? "taken" : "free";

  const open = view.phase === "open";
  const big = Boolean(mine) || view.isOrganizer || !view.canReserve;
  const summary = event.cancelled
    ? "Nobody is expected"
    : open
      ? `${view.spotsLeft} of ${capacity} spots left`
      : guests.length === 0
        ? "Nobody saved a spot"
        : `${event.checked_in} of ${guests.length} guests arrived`;
  const key: [SeatState, string][] = [["taken", open ? "Taken" : "Not here"], ["free", "Free"]];
  if (marked) key.unshift(["marked", view.spot === "held" ? "Your spot" : "Next spot"]);
  if (event.checked_in > 0) key.push(["here", "Arrived"]);
  if (mine?.status.tag === "CheckedIn") key.unshift(["arrived", "You, checked in"]);
  // While spots can be saved the key explains what will come. Afterwards, only what is there.
  const drawn = new Set(Array.from({ length: capacity }, (_, i) => stateOf(i + 1)));
  const shownKey = key.filter(([state]) => open || drawn.has(state));

  const [tone, state] =
    open && view.spotsLeft === 0 ? (["info", "Full"] as const) : (STATES[event.cancelled ? "cancelled" : view.phase]);

  const when = formatWhen(startsAt, timezone, undefined, endsAt);
  const local = <LocalTime from={startsAt} until={endsAt} timezone={timezone} />;
  // The ticket has it while it can still help: forgetting a spot costs money.
  const inTicket = view.spot === "held" && open;
  const entry = { title, place, startsAt, endsAt, url: `${location.origin}/e/${instance}/${id}` };
  const calendar = (open || view.phase === "started") && !inTicket && <AddToCalendar {...entry} />;
  const giveUpBy = cutoffAt(event, config);
  const ticketCalendar = inTicket && (
    <>
      <AddToCalendar
        {...entry}
        look={view.isOrganizer ? "soft" : "main"}
        ticket={{ giveUpBy, deadline: formatWhen(giveUpBy, timezone) }}
      />
      {view.canGiveUp && <p className="text-center text-sm text-soft">The entry also says until when you can give up your spot.</p>}
    </>
  );
  const where = linkTo(place) ? (
    <a
      className="inline-flex min-h-11 items-center text-ink underline underline-offset-4 hover:no-underline"
      href={linkTo(place)}
      target="_blank"
      rel="noreferrer nofollow"
    >
      {place}
    </a>
  ) : place;
  const facts = (
    <ul key="facts" className={`flex flex-col gap-3 lg:gap-4 ${view.spot === "held" ? "" : "md:order-first"} ${big ? "" : "max-md:hidden"}`}>
      <Where mark={<Day unix={startsAt} timezone={timezone} />}>
        {when}
        {local}
        {calendar && <div className="mt-1">{calendar}</div>}
      </Where>
      <Where mark={<MapPin className="size-5" />}>{where}</Where>
    </ul>
  );
  const guided = instance === "fast" && view.isOrganizer;
  const cards = [
    // The demo guide has its own, and so has the organizer's card, unless the event was cancelled.
    !guided && !(view.isOrganizer && !event.cancelled) && <CloseEvent key="close" {...{ instance, id, data, view, now, refresh }} />,
    view.isOrganizer && <OrganizerPanel key="organizer" {...{ instance, id, data, view, now, refresh }} />,
    <ReservePanel key="spot" {...{ instance, id, data, view, now, refresh, next, nickname }} calendar={ticketCalendar} attendee={viewer} onOwn={dropCarriedTicket} />,
  ];

  return (
    <main className="page flex-1 pt-2 pb-16 lg:pt-5 lg:pb-22">
      <div role="status" className="mb-6 empty:sr-only">
        {offline && <Notice tone="problem">Can’t reach the network. What you see may be out of date.</Notice>}
      </div>
      {guided && <DemoGuide {...{ id, data, view, now, refresh }} />}
      <div className={EVENT_GRID}>
        <div className="min-w-0 md:col-start-2 md:row-start-1">
          <h1 className="text-page">{title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <Chip tone={tone}>{state}</Chip>
            {instance === "fast" && <p className="text-sm text-soft">Demo event, shortened to minutes</p>}
          </div>
        </div>
        {/* On a phone the room is small, after the name, with the date and place beside it, so a guest knows what for before the button asks for money. With a ticket, an event to look after, or nothing to do it is large and last. */}
        <section
          aria-label="The room"
          className={`min-w-0 self-start md:sticky md:top-6 md:col-start-1 md:row-span-2 md:row-start-1 ${big ? "max-md:order-last" : "max-md:flex max-md:flex-wrap max-md:items-start max-md:gap-4"}`}
        >
          <div className={`@container rounded-card ${big ? "" : "max-md:w-24 max-md:shrink-0"}`}>
            <Room {...{ title, capacity, stateOf }} label={`Seat map. ${summary}.`} />
          </div>
          <div className={big ? "mt-5" : "min-w-0 flex-1 basis-32 md:mt-5"}>
            <h2 className="text-card">{summary}</h2>
            {!big && (
              <div className="mt-1 text-sm font-semibold [overflow-wrap:anywhere] md:hidden">
                <p>{when}</p>
                {local}
                <p>{where}</p>
                {calendar}
              </div>
            )}
            <div className={`mt-2 ${big ? "" : "max-md:hidden"}`}><RoomKey items={shownKey} /></div>
          </div>
        </section>
        <div className="flex min-w-0 flex-col gap-4 md:col-start-2 md:row-start-2 lg:gap-7">
          {/* At the door the ticket is what counts, and before a spot is saved the button is. The keys let them move up without starting over. On a phone the cards go first so the Save button fits; from md up the facts lead (md:order-first), so the screen order differs from the DOM order. Before a spot is saved a phone has them beside the room instead. A held spot keeps its ticket first, so the code is on screen at the door. */}
          {view.spot === "held" || view.canReserve ? [...cards, facts] : [facts, ...cards]}
          {/* Once it has started, only for someone whose deposit can still go either way. */}
          {(open || (view.spot === "held" && (view.phase === "started" || view.phase === "closing"))) && mine?.status.tag !== "CheckedIn" && (
            <Outcomes
              fold={view.canReserve && !view.isOrganizer}
              money={formatDollars(event.input.deposit)}
              fund={config.funds[event.input.fund]}
              contract={contractIdFor(instance)}
              others={view.isOrganizer && view.spot !== "held"}
            />
          )}
        </div>
      </div>
    </main>
  );
}

/** Every way a guest's deposit can go. Folded where the card that saves a spot has just said the main two. */
function Outcomes({ money, fund, contract, fold, others }: {
  money: string;
  fund: Fund | undefined;
  contract: string;
  fold: boolean;
  /** For an organizer, who reads about their guests' deposits. */
  others: boolean;
}) {
  const to = `To ${fund?.name ?? "the event’s fund"}`;
  const rows = others
    ? [
        ["Back to the guest", "They show up, they give up the spot in time, the event is cancelled, or nobody at all is checked in."],
        [to, "They don’t come."],
      ]
    : [
        ["Back to you", "You show up, you give up the spot in time, the event is cancelled, or nobody at all is checked in."],
        [to, "You don’t come."],
      ];
  const title = `Where a ${money} deposit goes`;
  const list = (
    <>
      <dl className="border-t border-line">
        {rows.map(([where, when]) => (
          <div key={where} className="grid gap-x-5 gap-y-0.5 border-b border-line py-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <dt className="font-semibold">{where}</dt>
            <dd className="text-soft">{when}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-soft">A contract holds the deposit. It has no admin, and nobody can change its rules.</p>
      <p className="flex flex-wrap gap-x-5">
        <Proof address={contract}>The contract</Proof>
        {fund && <Proof address={fund.address}>The fund</Proof>}
      </p>
    </>
  );
  if (fold) return <Fold title={title}>{list}</Fold>;
  return (
    <section>
      <h2 className="mb-3 text-card">{title}</h2>
      {list}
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
      <span className="bg-line py-1 text-sm leading-none font-semibold text-ink">{month}</span>
      <span className="m-auto font-semibold text-ink">{day}</span>
    </span>
  );
}

export const STATES: Record<Phase, ["info" | "good" | "warning" | "problem", string]> = {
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

function dropCarriedTicket() {
  if (!location.hash.includes("ticket=")) return;
  history.replaceState(history.state, "", location.pathname + location.search);
  // Replacing the address tells nobody by itself.
  window.dispatchEvent(new HashChangeEvent("hashchange"));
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
