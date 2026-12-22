"use client";

import { CloudOff, RotateCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Config } from "@/bindings/showup/types";
import { type OrganizedEvent, readOrganized } from "@/lib/client/organized";
import { showup } from "@/lib/client/showup";
import { describe } from "@/lib/event-view";
import { formatWhen } from "@/lib/time";
import { useAccount } from "./Account";
import { AccountCard } from "./AccountCard";
import { STATES } from "./EventPage";
import { useFollow } from "./focus";
import { Room } from "./Room";
import { Button, ButtonLink, Chip } from "./ui";
import { useNow } from "./useEvent";

export function YourEvents() {
  const { me, signIn } = useAccount();
  const follow = useFollow("your-events-result", me);
  return (
    <div className="page pt-2 pb-12 lg:pt-5">
      <h1 className="text-3xl lg:text-4xl">Your events</h1>
      <div id="your-events-result" tabIndex={-1} className="mt-6 outline-none">
        {me === undefined ? (
          <Skeleton />
        ) : me === null ? (
          <Say text="Sign in to see the events you’ve created.">
            <Button size="medium" onClick={() => void follow(() => signIn().then(() => true, () => false))}>Sign in</Button>
          </Say>
        ) : (
          <>
            <AccountCard address={me} />
            <Rows key={me} organizer={me} />
          </>
        )}
      </div>
    </div>
  );
}

function Say({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <p className="text-lg text-soft">{text}</p>
      {children}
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

function Rows({ organizer }: { organizer: string }) {
  const [attempt, setAttempt] = useState(0);
  const [read, setRead] = useState<{ events: OrganizedEvent[]; configs?: Record<string, Config>; state: "loading" | "done" | "offline" }>({
    events: [],
    state: "loading",
  });

  // A page kept hidden runs this again when it comes back, so a read replaces what an older one showed.
  useEffect(() => {
    let stale = false;
    const all: OrganizedEvent[] = [];
    Promise.all([showup("live").config(), showup("fast").config()])
      .then(([live, fast]) => {
        const configs = { live, fast };
        return readOrganized(organizer, (found) => {
          if (stale) return;
          all.push(...found);
          setRead((was) => ({ ...was, events: [...all], configs }));
        }).then(() => !stale && setRead({ events: [...all], configs, state: "done" }));
      })
      .catch(() => !stale && setRead((was) => ({ ...was, state: "offline" })));
    return () => {
      stale = true;
    };
  }, [organizer, attempt]);

  const retry = () => {
    setRead((was) => ({ ...was, state: "loading" }));
    setAttempt((n) => n + 1);
  };
  const { events, configs, state } = read;
  const now = useNow();
  const newest = [...events].sort((a, b) => Number(b.event.input.starts_at - a.event.input.starts_at));

  return (
    <>
      {configs && newest.length > 0 && (
        <ul aria-label="Events you organize" className="grid gap-3">
          {newest.map((found) => <Row key={`${found.instance}${found.id}`} found={found} config={configs[found.instance]} now={now} />)}
        </ul>
      )}
      {state === "loading" && newest.length === 0 && <Skeleton />}
      {state === "done" && newest.length === 0 && (
        <Say text="You haven’t created an event with this account.">
          <ButtonLink href="/new" size="medium">Create event</ButtonLink>
        </Say>
      )}
      {state === "offline" && (
        <div role="alert" className="mt-4 flex flex-col items-start gap-3">
          <p className="flex items-center gap-2 text-soft">
            <CloudOff aria-hidden className="size-5 shrink-0" />
            We can’t load your events. Your connection or the Stellar test network isn’t answering.
          </p>
          <Button look="quiet" size="medium" icon={RotateCw} onClick={retry}>Try again</Button>
        </div>
      )}
    </>
  );
}

function Row({ found: { instance, id, event }, config, now }: { found: OrganizedEvent; config: Config; now: number }) {
  const { title, capacity, starts_at, timezone } = event.input;
  const [tone, label] = STATES[event.cancelled ? "cancelled" : describe(event, undefined, undefined, now, config).phase];
  return (
    <li>
      <Link
        href={`/e/${instance}/${id}`}
        className="flex min-h-24 items-center gap-4 rounded-card bg-white p-3 ring-1 ring-line transition-colors hover:ring-ink"
      >
        <div aria-hidden className="w-20 shrink-0">
          <Room title={title} capacity={capacity} stateOf={() => "free"} label="" />
        </div>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-semibold">{title}</span>
          <span className="block text-soft">{formatWhen(Number(starts_at), timezone)}</span>
          <span className="mt-1 flex flex-wrap gap-2">
            <Chip tone={tone}>{label}</Chip>
            {instance === "fast" && <Chip>Demo</Chip>}
          </span>
        </span>
      </Link>
    </li>
  );
}
