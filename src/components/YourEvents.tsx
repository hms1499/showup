"use client";

import { CloudOff, RotateCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Config } from "@/bindings/showup/types";
import { readYourEvents, type YourEvent } from "@/lib/client/organized";
import { showup } from "@/lib/client/showup";
import { messageFor } from "@/lib/errors";
import { describe } from "@/lib/event-view";
import { formatDollars } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { useAccount } from "./Account";
import { AccountCard } from "./AccountCard";
import { STATES } from "./EventPage";
import { useFollow } from "./focus";
import { Chair, Room } from "./Room";
import { Button, ButtonLink, CARD, Chip, Failure } from "./ui";
import { useNow } from "./useEvent";

export function YourEvents() {
  const { me } = useAccount();
  // Here, because the card with the button is gone once signed in.
  const follow = useFollow("your-events-result", me);
  return (
    <div className="page pt-2 pb-12 lg:pt-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="text-page">Your events</h1>
        {me && <ButtonLink href="/new" size="medium">Create event</ButtonLink>}
      </div>
      <div id="your-events-result" tabIndex={-1} className="mt-6 outline-none">
        {me === undefined ? (
          <Skeleton />
        ) : me === null ? (
          <SignedOut follow={follow} />
        ) : (
          <>
            <AccountCard address={me} />
            <Rows key={me} me={me} />
          </>
        )}
      </div>
    </div>
  );
}

function SignedOut({ follow }: { follow: ReturnType<typeof useFollow> }) {
  const { signIn } = useAccount();
  const [problem, setProblem] = useState("");
  return (
    <div className={`${CARD} mx-auto flex max-w-sm flex-col items-center gap-4 text-center`}>
      <Chair state="free" className="size-24 rounded-card bg-floor" />
      <p>Sign in to see your spots and the events you’ve created.</p>
      <Button
        className="w-full"
        onClick={() => {
          setProblem("");
          void follow(() => signIn().then(() => true, (error) => (setProblem(messageFor(error).text), false)));
        }}
      >
        Sign in
      </Button>
      <div role="status" className="w-full text-left empty:sr-only">
        {problem && <Failure>{problem}</Failure>}
      </div>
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

function Rows({ me }: { me: string }) {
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

  const retry = () => {
    setRead((was) => ({ ...was, state: "loading" }));
    setAttempt((n) => n + 1);
  };
  const { events, configs, state } = read;
  const now = useNow();
  const newest = [...events].sort((a, b) => Number(b.event.input.starts_at - a.event.input.starts_at));
  const rowsOf = (events: YourEvent[], as: "guest" | "organizer") =>
    configs ? events.map((found) => <Row key={`${found.instance}${found.id}`} {...{ found, as, now }} config={configs[found.instance]} />) : [];
  const lists = [
    { title: "Your spots", label: "Events you have a spot at", rows: rowsOf(newest.filter(({ mine }) => mine), "guest") },
    { title: "Events you created", label: "Events you organize", rows: rowsOf(newest.filter(({ event }) => event.organizer === me), "organizer") },
  ];

  return (
    <>
      {configs && lists.map(({ title, label, rows }) => rows.length > 0 && (
        <section key={title} className="mb-8">
          <h2 className="mb-4 text-card">{title}</h2>
          <ul aria-label={label} className="grid gap-5">{rows}</ul>
        </section>
      ))}
      {state === "loading" && newest.length === 0 && <Skeleton />}
      {state === "done" && newest.length === 0 && (
        <p className="text-soft">You haven’t saved a spot or created an event with this account.</p>
      )}
      {state === "offline" && (
        <div role="alert" className="mt-4 flex flex-col items-start gap-3">
          <p className="flex items-center gap-2 text-soft">
            <CloudOff aria-hidden className="size-5 shrink-0" />
            We can’t load your events. Your connection or the Stellar test network isn’t answering.
          </p>
          <Button look="soft" size="medium" icon={RotateCw} onClick={retry}>Try again</Button>
        </div>
      )}
    </>
  );
}

/** When on the left of a line, what on the right. On a phone when stands above what. */
function Row({ found: { instance, id, event, taken, mine }, as, config, now }: {
  found: YourEvent;
  /** Someone can be both, and then the event is in both lists. */
  as: "guest" | "organizer";
  config: Config;
  now: number;
}) {
  const { title, capacity, starts_at, timezone } = event.input;
  const view = describe(event, mine, undefined, now, config);
  const [tone, label] = STATES[event.cancelled ? "cancelled" : view.phase];
  const spot = as === "guest" ? mine?.spot : undefined;
  return (
    <li className="group relative grid grid-cols-[minmax(0,1fr)] gap-2 pl-7 md:grid-cols-[8rem_minmax(0,1fr)] md:gap-14 md:pl-0">
      <span aria-hidden className="absolute top-2 left-0 size-3 rounded-full bg-ink md:left-[9.625rem]" />
      <span aria-hidden className="absolute top-6 -bottom-5 left-[5px] border-l-2 border-line group-last:hidden md:left-[9.9375rem]" />
      <p className="text-soft">{formatWhen(Number(starts_at), timezone)}</p>
      <Link
        href={`/e/${instance}/${id}`}
        className="flex items-center gap-4 rounded-card bg-white p-4 ring-1 ring-line transition-shadow duration-150 hover:ring-ink"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-card [overflow-wrap:anywhere] font-semibold tracking-tight">{title}</span>
          <span className="mt-1 block text-soft">
            {spot ? `Spot ${spot}. ${depositOf(view, formatDollars(event.input.deposit))}` : `${taken ?? event.held + event.checked_in} of ${capacity} spots taken`}
          </span>
          <span className="mt-2 flex flex-wrap gap-2">
            <Chip tone={tone}>{label}</Chip>
            {instance === "fast" && <Chip>Demo</Chip>}
          </span>
        </span>
        <span aria-hidden className="w-20 shrink-0 sm:w-24">
          <Room title={title} capacity={capacity} stateOf={(n) => (n === spot ? "marked" : "free")} label="" />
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
