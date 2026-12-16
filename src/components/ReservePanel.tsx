"use client";

import { useRef, useState } from "react";
import { showup } from "@/lib/client/showup";
import type { Instance } from "@/lib/config";
import { cutoffAt, type describe, graceEnds } from "@/lib/event-view";
import { formatDollars } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { useAccount } from "./Account";
import { Proof } from "./Proof";
import { TicketCard } from "./TicketCard";
import { Button, Notice, TEXT_ACTION } from "./ui";
import { useAction } from "./useAction";
import type { EventData } from "./useEvent";

export function ReservePanel({
  instance, id, data, view, now, refresh, next, attendee, nickname,
}: {
  instance: Instance;
  id: number;
  data: EventData;
  view: ReturnType<typeof describe>;
  now: number;
  refresh: () => void;
  next: number | undefined;
  attendee: string | undefined;
  nickname: string | undefined;
}) {
  const { me, signUp, signIn } = useAccount();
  const { event, config, mine } = data;
  const api = showup(instance);
  const action = useAction();
  const [doing, setDoing] = useState<"save" | "give up" | "claim">("save");
  const [step, setStep] = useState("");
  const [hash, setHash] = useState<string>();
  const [asking, setAsking] = useState(false);
  // Who a first-time guest became, for checking the ledger after a lost answer.
  const who = useRef(me);

  const { timezone, deposit } = event.input;
  const money = formatDollars(deposit);
  const fund = config.funds[event.input.fund]?.name ?? "the event’s fund";
  const cutoff = cutoffAt(event, config);
  const closes = graceEnds(event, config);
  const at = (unix: number) => formatWhen(unix, timezone);

  const statusOf = async () => (who.current ? (await api.reservation(id, who.current))?.status.tag : undefined);

  async function save(enter: () => Promise<string>) {
    setDoing("save");
    setHash(undefined);
    await action.start(
      async () => {
        setStep("Follow your device’s prompt. Setting up takes about 10 seconds.");
        who.current = me ?? (await enter());
        // Someone signing in may have saved a spot on another device.
        if ((await statusOf()) === "Reserved") return;
        setStep(`Confirm the ${money} deposit with your device’s screen lock. It then takes about 10 seconds.`);
        setHash((await api.reserve(id, who.current, deposit)).hash);
      },
      async () => (await statusOf()) === "Reserved",
    );
    refresh();
  }

  async function giveUp() {
    setDoing("give up");
    setStep(`Confirm with your device’s screen lock. Your ${money} is back in about 10 seconds.`);
    setHash(undefined);
    await action.start(
      async () => {
        who.current = me ?? (await signIn());
        setHash((await api.giveUp(id, who.current)).hash);
      },
      async () => (await statusOf()) === "GaveUp",
    );
    setAsking(false);
    refresh();
  }

  /** Needs no passkey: the contract can only pay this guest. */
  async function claim() {
    setDoing("claim");
    setStep(`Your ${money} is back in about 10 seconds.`);
    who.current = attendee;
    await action.start(() => api.refund(id, [attendee!]), async () => (await statusOf()) === "Refunded");
    refresh();
  }

  // The ledger may show the result before the answer arrives. Then there is nothing left to say.
  const status = (view.spot === "held") === (doing !== "save") && (
    <div role="status" className="empty:hidden">
      {action.state === "working" && <Notice>{step}</Notice>}
      {action.state === "confirming" && (
        <Notice>Confirming. The network is slow to answer, so we’re checking. You won’t be charged twice.</Notice>
      )}
      {action.state === "failed" && <Notice tone="problem">{action.message}</Notice>}
    </div>
  );
  const lastCall = now > cutoff;
  // Until then we'd offer a spot to someone who already has one.
  const known = me !== undefined && data.viewer === attendee;

  if (view.spot === "held" && mine && attendee) {
    return (
      <Panel>
        <TicketCard {...{ instance, id, attendee, nickname }} spot={mine.spot} title={event.input.title} when={at(Number(event.input.starts_at))}>
        <p className="flex flex-wrap items-center justify-between gap-x-4">
          <strong>{money} deposit held</strong>
          <Proof {...{ instance, hash }} />
        </p>
        {view.phase === "needs-refunds" ? (
          <Notice tone="warning">
            {event.cancelled ? "The organizer cancelled this event." : "Nobody was checked in at this event."} Your{" "}
            {money} is due back to you.
            <Button className="mt-3 w-full" onClick={claim} disabled={action.busy}>Get my {money} back</Button>
          </Notice>
        ) : view.phase === "closing" ? (
          <Notice tone="warning">
            You’re not checked in yet. Ask the organizer before {at(closes)}.
            {view.forfeitsAt ? ` After that, your ${money} goes to ${fund}.` : ""}
          </Notice>
        ) : (
          <p>Show this at the door and get your {money} back.</p>
        )}
        </TicketCard>
        {status}
        {view.canGiveUp &&
          (asking ? (
            <div className="flex flex-col gap-3">
              <p>Give up spot {mine.spot}? Your {money} comes straight back, and someone else can take the spot.</p>
              <Button look="dark" onClick={giveUp} disabled={action.busy}>Give up my spot</Button>
              <Button look="quiet" onClick={() => setAsking(false)} disabled={action.busy}>Keep my spot</Button>
            </div>
          ) : (
            <p className="text-sm">
              Change of plans? You can give up your spot until {at(cutoff)}.{" "}
              <button type="button" className={TEXT_ACTION} onClick={() => setAsking(true)}>Give up my spot</button>
            </p>
          ))}
        {!view.canGiveUp && view.phase === "open" && <p className="text-sm">This spot can’t be given up anymore.</p>}
        <TestMoney />
      </Panel>
    );
  }

  return (
    <Panel>
      {view.spot === "returned" && (
        <Notice tone="good">
          <strong className="text-lg">{money} returned</strong>
          <p>
            {mine?.status.tag === "CheckedIn"
              ? "You’re checked in. Thanks for showing up."
              : mine?.status.tag === "GaveUp"
                ? "You gave up your spot."
                : event.cancelled
                  ? "The organizer cancelled this event."
                  : "Nobody was checked in at this event, so everyone got their deposit back."}
          </p>
          <Proof {...{ instance, hash }} />
        </Notice>
      )}
      {view.spot === "missed" && (
        <Notice tone="warning">
          You weren’t checked in by {at(closes)}, so your {money} {event.settled ? "went" : "goes"} to {fund}.
        </Notice>
      )}
      {view.canReserve && next && (
        <>
          <div className="hidden items-center gap-5 lg:flex">
            <span className="seat size-24 bg-mine text-2xl font-extrabold">{next}</span>
            <strong className="text-xl leading-tight">This spot<br />is free</strong>
          </div>
          <p>
            Put down {money} to save your spot. Show up and get it back. If you don’t come, it goes to {fund}.
          </p>
          {lastCall ? (
            <Notice tone="warning">This spot can’t be given up. It’s too close to the start.</Notice>
          ) : (
            <p className="text-sm">Change of plans? You can give up your spot until {at(cutoff)}.</p>
          )}
          {status}
          <SaveButton main={!view.isOrganizer} busy={action.busy} ready={known} money={money} onSave={() => save(signUp)} />
          {known && !me && !action.busy && (
            <button type="button" className={`${TEXT_ACTION} self-start text-sm`} onClick={() => save(signIn)}>
              I’ve used ShowUp before
            </button>
          )}
        </>
      )}
      {!view.canReserve && view.spot === "none" && (
        <>
          <p className="text-lg font-semibold">{CLOSED[view.phase] ?? "Every spot is taken."}</p>
          {view.phase === "settled" && <Outcome {...{ data, money, fund }} />}
          {view.phase !== "open" && <Proof instance={instance} />}
          {view.phase === "open" && <p>If someone gives up their spot before {at(cutoff)}, it shows here.</p>}
          {status}
        </>
      )}
      <TestMoney />
    </Panel>
  );
}

/** Where the deposits of a finished event ended up. */
function Outcome({ data: { event, guests }, money, fund }: { data: EventData; money: string; fund: string }) {
  const missed = event.settled ? guests.filter((guest) => guest.status === "Reserved").length : 0;
  const back = guests.length - missed;
  const people = (n: number) => (n === 1 ? "1 guest" : `${n} guests`);
  if (guests.length === 0) return null;
  return (
    <p>
      {back > 0 && `${people(back)} got their ${money} back. `}
      {missed > 0 && `${people(missed)} didn’t come, so ${missed === 1 ? `that ${money}` : `${money} each`} went to ${fund}.`}
    </p>
  );
}

const CLOSED: Partial<Record<ReturnType<typeof describe>["phase"], string>> = {
  started: "This event has started, so spots can’t be saved anymore.",
  closing: "This event is over.",
  "needs-settling": "This event is over.",
  settled: "This event is over.",
  "needs-refunds": "This event isn’t happening. Deposits go back to the guests.",
  cancelled: "The organizer cancelled this event. Every deposit is back with its guest.",
};

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <section
      id="your-spot"
      aria-label="Your spot"
      className="flex flex-col gap-4 lg:[--color-quiet:#fff] lg:gap-5 lg:rounded-panel lg:bg-pale lg:p-8"
    >
      {children}
    </section>
  );
}

function SaveButton({
  main, busy, ready, money, onSave,
}: {
  /** The page’s one main action, unless an organizer is looking. */
  main: boolean;
  busy: boolean;
  ready: boolean;
  money: string;
  onSave: () => void;
}) {
  if (typeof PublicKeyCredential === "undefined") {
    return (
      <Notice tone="problem">
        This browser can’t save a spot. Copy the link and open it in Safari or Chrome.
        <button
          type="button"
          className={`${TEXT_ACTION} block`}
          onClick={() => void navigator.clipboard?.writeText(location.href)}
        >
          Copy the link
        </button>
      </Notice>
    );
  }
  return (
    // Stays within reach of a thumb while the seats scroll.
    <div className={main ? "sticky bottom-0 -mx-5 bg-white px-5 py-3 lg:static lg:mx-0 lg:bg-transparent lg:p-0" : ""}>
      <Button look={main ? "main" : "quiet"} className="w-full" onClick={onSave} disabled={busy || !ready}>
        {busy ? "Saving your spot" : `Save my spot, ${money}`}
      </Button>
    </div>
  );
}

function TestMoney() {
  return <p className="text-sm">Test money only</p>;
}
