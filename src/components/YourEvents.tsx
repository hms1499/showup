"use client";

import { ArrowDown, CloudOff, RotateCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Config } from "@/bindings/showup/types";
import { readYourEvents, type YourEvent } from "@/lib/client/organized";
import type { RecentEvent } from "@/lib/client/recent";
import { showup } from "@/lib/client/showup";
import type { describe } from "@/lib/event-view";
import { formatDollars } from "@/lib/money";
import { dayLabel, dayOf, formatWhen, monthLabel } from "@/lib/time";
import { arrange, groupBy, type Listed } from "@/lib/your-events";
import { useAccount } from "./Account";
import { AccountCard } from "./AccountCard";
import { AccountEntry } from "./AccountEntry";
import { STATES } from "./EventPage";
import { useFollow } from "./focus";
import { Chair, Room } from "./Room";
import { Button, ButtonLink, CARD, Chip, CHOICE, CHOICE_BAR, TEXT_ACTION } from "./ui";
import { useBalance } from "./useBalance";
import { useNow } from "./useEvent";
import { useViewed, ViewedEvents } from "./ViewedEvents";

export function YourEvents() {
  const { me } = useAccount();
  const balance = useBalance(me);
  const viewed = useViewed(me);
  // Here, because the card with the button is gone once signed in.
  const follow = useFollow("your-events-result", me);
  return (
    <div className="page pt-2 pb-12 lg:pt-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="text-page">Your events</h1>
        {me && <ButtonLink href="/new" size="medium">Create event</ButtonLink>}
      </div>
      {/* The account comes after the events, so what it holds shows up here too. */}
      {me && (
        <a href="#your-account" className={`${TEXT_ACTION} mt-1`}>
          Your ShowUp account: {balance === undefined ? "…" : formatDollars(balance)}
          <ArrowDown aria-hidden className="size-4" />
        </a>
      )}
      <div id="your-events-result" tabIndex={-1} className="mt-6 outline-none">
        {me === undefined ? (
          <Skeleton />
        ) : me === null ? (
          <div className={viewed.length > 0 ? "grid items-start gap-x-10 gap-y-8 lg:grid-cols-[24rem_minmax(0,1fr)]" : ""}>
            <SignedOut follow={follow} />
            {viewed.length > 0 && <ViewedEvents events={viewed} signedIn={false} />}
          </div>
        ) : (
          <>
            <Rows key={me} me={me} viewed={viewed} />
            <AccountCard address={me} balance={balance} />
          </>
        )}
      </div>
    </div>
  );
}

function SignedOut({ follow }: { follow: ReturnType<typeof useFollow> }) {
  return (
    <div className={`${CARD} mx-auto flex w-full max-w-sm flex-col items-center gap-4 text-center`}>
      <Chair state="free" className="size-24 rounded-card bg-floor" />
      <p>Sign in to see your spots and the events you’ve created.</p>
      <AccountEntry follow={follow} />
    </div>
  );
}

function Skeleton() {
  return (
    <ul aria-hidden className="grid animate-pulse gap-3">
      {[0, 1, 2].map((i) => <li key={i} className="h-24 rounded-card bg-line" />)}
    </ul>
  );
}

const PAGE = 10;
/** The heading for events that have started, until check-in closes. They started first, so they come first. */
const ON_NOW = "On now";

function Rows({ me, viewed }: { me: string; /** Everything this browser has opened. */ viewed: RecentEvent[] }) {
  const [attempt, setAttempt] = useState(0);
  const [read, setRead] = useState<{ events: YourEvent[]; configs?: Record<string, Config>; state: "loading" | "done" | "offline" }>({
    events: [],
    state: "loading",
  });

  // A page kept hidden runs this again when it comes back, so a read replaces what an older one showed.
  useEffect(() => {
    let stale = false;
    const all: YourEvent[] = [];
    Promise.all([showup("live").config(), showup("fast").config()])
      .then(([live, fast]) => {
        const configs = { live, fast };
        return readYourEvents(me, (found) => {
          if (stale) return;
          all.push(...found);
          setRead((was) => ({ ...was, events: [...all], configs }));
        }).then(() => !stale && setRead({ events: [...all], configs, state: "done" }));
      })
      .catch(() => !stale && setRead((was) => ({ ...was, state: "offline" })));
    return () => {
      stale = true;
    };
  }, [me, attempt]);

  // "Send it to your wallet" on an event leads to the account, which the list has just pushed down.
  useEffect(() => {
    if (read.state !== "loading" && location.hash === "#your-account") document.getElementById("your-account")?.scrollIntoView();
  }, [read.state]);

  const retry = () => {
    setRead((was) => ({ ...was, state: "loading" }));
    setAttempt((n) => n + 1);
  };
  const { events, configs, state } = read;
  const now = useNow();
  const [tab, setTab] = useState<"upcoming" | "past" | "viewed">("upcoming");
  const [shown, setShown] = useState(PAGE);
  const pastList = useRef<HTMLDivElement>(null);
  const { needs, upcoming, past } = arrange(configs ? events : [], me, configs ?? {}, now);
  const yours = new Set(events.map(keyOf));
  // Until every event is read, one of theirs could look like one they only opened.
  const others = state === "loading" ? undefined : viewed.filter((event) => !yours.has(keyOf(event)));
  const startOf = ({ event }: Listed) => [Number(event.input.starts_at), event.input.timezone] as const;

  /** The button may go away, so the keyboard moves to the first event it brought. */
  function showMore() {
    flushSync(() => setShown(shown + PAGE));
    pastList.current?.querySelectorAll("a")[shown]?.focus();
  }

  return (
    <>
      {needs.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-4 text-card">Needs you</h2>
          <ul aria-label="Needs you" className="grid gap-3">
            {needs.map((found) => <Row key={keyOf(found)} {...{ found, now }} withDay />)}
          </ul>
        </section>
      )}
      {configs && events.length > 0 && (
        <div className="mb-8">
          <div role="group" aria-label="Which events" className={`${CHOICE_BAR} mb-6 sm:max-w-md`}>
            {([["upcoming", "Upcoming", upcoming], ["past", "Past", past], ["viewed", "Viewed", others]] as const).map(([own, name, list]) => (
              <button key={own} type="button" className={CHOICE} aria-pressed={tab === own} onClick={() => setTab(own)}>
                {name} <span className="font-normal text-soft tabular-nums">{list?.length}</span>
              </button>
            ))}
          </div>
          {tab === "upcoming" ? (
            <>
              {upcoming.length === 0 && state !== "loading" && <p className="text-soft">Nothing is coming up.</p>}
              <ul aria-label="Upcoming events" className="grid gap-6">
                {groupBy(upcoming, (found) => (found.view.phase === "open" ? dayLabel(...startOf(found), now) : ON_NOW)).map(([day, list]) => (
                  <li key={day} className="group relative grid grid-cols-[minmax(0,1fr)] gap-3 pl-7 md:grid-cols-[8rem_minmax(0,1fr)] md:gap-14 md:pl-0">
                    <span aria-hidden className="absolute top-1.5 left-0 size-3 rounded-full bg-ink md:left-[9.625rem]" />
                    <span aria-hidden className="absolute top-6 -bottom-6 left-[5px] border-l-2 border-line group-last:hidden md:left-[9.9375rem]" />
                    <h2 className="text-base">{day}</h2>
                    <ul className="grid gap-3">{list.map((found) => <Row key={keyOf(found)} {...{ found, now }} withDay={day === ON_NOW} />)}</ul>
                  </li>
                ))}
              </ul>
            </>
          ) : tab === "viewed" ? (
            others && (others.length > 0
              ? <ViewedEvents events={others} signedIn />
              : <p className="text-soft">You haven’t opened anyone else’s event in this browser.</p>)
          ) : (
            <div ref={pastList} className="flex flex-col gap-6">
              {past.length === 0 && state !== "loading" && <p className="text-soft">No past events yet.</p>}
              {groupBy(past.slice(0, shown), (found) => monthLabel(...startOf(found))).map(([month, list]) => (
                <section key={month}>
                  <h2 className="mb-3 text-base">{month}</h2>
                  <ul aria-label={`Past events, ${month}`} className="divide-y divide-line overflow-hidden rounded-card bg-white ring-1 ring-line">
                    {list.map((found) => <PastRow key={keyOf(found)} found={found} />)}
                  </ul>
                </section>
              ))}
              {past.length > shown && <Button look="soft" size="medium" className="self-start" onClick={showMore}>Show more</Button>}
            </div>
          )}
        </div>
      )}
      {state === "loading" && events.length === 0 && <Skeleton />}
      {state === "done" && events.length === 0 && (
        <p className="mb-8 text-soft">You haven’t saved a spot or created an event with this account.</p>
      )}
      {state === "offline" && (
        <div role="alert" className="mb-8 flex flex-col items-start gap-3">
          <p className="flex items-center gap-2 text-soft">
            <CloudOff aria-hidden className="size-5 shrink-0" />
            We can’t load your events. Your connection or the Stellar test network isn’t answering.
          </p>
          <Button look="soft" size="medium" icon={RotateCw} onClick={retry}>Try again</Button>
        </div>
      )}
      {/* Without events of their own there are no tabs, so it stands by itself. */}
      {events.length === 0 && others && others.length > 0 && <div className="mb-8"><ViewedEvents events={others} signedIn /></div>}
    </>
  );
}

const keyOf = ({ instance, id }: Pick<YourEvent, "instance" | "id">) => `${instance}${id}`;

/** A line for each part this person has in it: they can be both. */
function partsOf({ event, taken, mine, view }: Listed): [string, string][] {
  const spots = `${taken ?? event.held + event.checked_in} of ${event.input.capacity} spots taken`;
  return [
    ...(view.isOrganizer ? [["Organizer", spots] as [string, string]] : []),
    ...(mine ? [["Guest", `Spot ${mine.spot}. ${depositOf(view, formatDollars(event.input.deposit))}`] as [string, string]] : []),
  ];
}

function Parts({ found }: { found: Listed }) {
  return partsOf(found).map(([part, text]) => (
    <span key={part} className="block"><span className="font-semibold text-ink">{part}</span> <span aria-hidden>·</span> {text}</span>
  ));
}

/** An event to look after or look forward to, with its room. */
function Row({ found, now, withDay = false }: { found: Listed; now: number; /** No heading above says the day. */ withDay?: boolean }) {
  const { instance, id, event, mine, view, needs } = found;
  const { title, capacity, starts_at, timezone } = event.input;
  const [tone, label] = needs ? (["warning", needs] as const) : STATES[view.phase];
  const day = withDay ? `${dayLabel(Number(starts_at), timezone, now)}, ` : "";
  return (
    <li>
      <Link
        href={`/e/${instance}/${id}`}
        className="flex items-center gap-4 rounded-card bg-white p-4 ring-1 ring-line transition-[box-shadow,scale] duration-150 active:scale-98 hover:shadow-lg hover:shadow-ink/15 hover:ring-ink"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-card [overflow-wrap:anywhere] font-bold tracking-tight">{title}</span>
          <span className="mt-1 block text-soft">
            <span className="block">{day}{formatWhen(Number(starts_at), timezone, undefined, undefined, {})}</span>
            <Parts found={found} />
          </span>
          <span className="mt-2 flex flex-wrap gap-2">
            <Chip tone={tone}>{label}</Chip>
            {instance === "fast" && <Chip>Demo</Chip>}
          </span>
        </span>
        <span aria-hidden className="w-20 shrink-0 sm:w-24">
          <Room title={title} capacity={capacity} stateOf={(n) => (n === mine?.spot ? "marked" : "free")} label="" />
        </span>
      </Link>
    </li>
  );
}

/** One that is over: when, what, and how it ended. */
function PastRow({ found }: { found: Listed }) {
  const { instance, id, event } = found;
  const { month, day } = dayOf(Number(event.input.starts_at), event.input.timezone);
  return (
    <li>
      <Link href={`/e/${instance}/${id}`} className="grid min-h-14 grid-cols-[3.5rem_minmax(0,1fr)] gap-x-3 px-4 py-3 transition-colors -outline-offset-3 hover:bg-canvas active:bg-canvas md:grid-cols-[3.5rem_minmax(0,1fr)_auto]">
        <span className="text-soft tabular-nums">{day} {month}</span>
        <span className="truncate font-semibold">{event.input.title}</span>
        <span className="text-sm text-soft max-md:col-start-2 md:text-right">
          {event.cancelled && <span className="block">Cancelled</span>}
          <Parts found={found} />
          {instance === "fast" && <span className="block">Demo</span>}
        </span>
      </Link>
    </li>
  );
}

function depositOf({ spot, phase }: ReturnType<typeof describe>, money: string): string {
  if (spot === "returned") return `${money} returned`;
  if (spot === "missed") return "You weren’t checked in";
  return phase === "needs-refunds" ? `Your ${money} is due back` : `${money} deposit held`;
}
