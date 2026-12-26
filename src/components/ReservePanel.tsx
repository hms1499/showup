"use client";

import { Fingerprint, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { showup } from "@/lib/client/showup";
import { contractIdFor, type Instance } from "@/lib/config";
import { cutoffAt, type describe, graceEnds } from "@/lib/event-view";
import { formatDollars } from "@/lib/money";
import { asksForUsdc } from "@/lib/usdc";
import { formatDeadline, formatWhen } from "@/lib/time";
import { AccountChoice } from "./AccountChoice";
import { AddUsdc } from "./AddUsdc";
import { useAccount } from "./Account";
import { useFollow, useQuestion } from "./focus";
import { NoPasskeys, usePasskeys } from "./NoPasskeys";
import { Proof } from "./Proof";
import { Chair } from "./Room";
import { SaveSteps } from "./SaveSteps";
import { TicketCard } from "./TicketCard";
import { useBalance } from "./useBalance";
import { Button, CARD, Failure, Fold, Notice, TEXT_ACTION } from "./ui";
import { UsdcOnStellar } from "./Usdc";
import { useAction } from "./useAction";
import type { EventData } from "./useEvent";

export function ReservePanel({
  instance, id, data, view, now, refresh, next, attendee, nickname, calendar, onOwn,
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
  /** Goes into the ticket. */
  calendar: React.ReactNode;
  /** Leave the ticket a link carried, for the page of whoever is signed in. */
  onOwn: () => void;
}) {
  const { me, returning, signUp, signIn } = useAccount();
  const { event, config, mine } = data;
  const api = showup(instance);
  const action = useAction();
  const [doing, setDoing] = useState<"save" | "give up" | "claim">("save");
  const [step, setStep] = useState("");
  const [hash, setHash] = useState<string>();
  // The ticket comes out once, after a save here. Opening it again, or coming back to the page, shows it still.
  const [issuing, setIssuing] = useState(false);
  const { asking, question, opener, ask, keep } = useQuestion();
  const follow = useFollow("your-spot", view.spot);
  // Someone this device knows may have a spot already, so a new account is the second choice.
  const [enter, otherWay] = returning ? [signIn, signUp] : [signUp, signIn];
  // Who a first-time guest became, for checking the ledger after a lost answer.
  const who = useRef(me);

  const { timezone, deposit } = event.input;
  const money = formatDollars(deposit);
  const fund = config.funds[event.input.fund]?.name ?? "the event’s fund";
  const cutoff = cutoffAt(event, config);
  const closes = graceEnds(event, config);
  const by = (unix: number) => formatDeadline(unix, timezone, Intl.DateTimeFormat().resolvedOptions().timeZone);
  const balance = useBalance(view.canReserve ? me : null);
  const funded = balance !== undefined && balance >= deposit;
  // Organizers need no USDC, so they see where to send it only once they press Save for themselves.
  const [askedToFund, setAskedToFund] = useState(false);
  // Only the press that asked for USDC takes the keyboard to the panel, and only once.
  const [fundingFocus, setFundingFocus] = useState(false);
  // Nobody this device knows, so they have an account to make and to fund.
  const newcomer = me === null && !returning;
  const showFunding = !!me && balance !== undefined && !funded && (!view.isOrganizer || askedToFund);

  const statusOf = async () => (who.current ? (await api.reservation(id, who.current))?.status.tag : undefined);

  async function save(enter: () => Promise<string>) {
    // Only offered once a carried ticket is spent, and the new spot may be another account’s.
    onOwn();
    setDoing("save");
    setHash(undefined);
    setIssuing(true);
    await follow(() => action.start(
      async () => {
        setStep("Follow your device’s prompt. Setting up takes about 10 seconds.");
        const fresh = !me;
        who.current = me ?? (await enter());
        // Someone signing in may have saved a spot on another device.
        if ((await statusOf()) === "Reserved") return;
        const ask = { fresh, organizer: view.isOrganizer, asked: askedToFund, deposit };
        if (asksForUsdc({ ...ask, balance: await api.balance(who.current) })) {
          setAskedToFund(true);
          setFundingFocus(true);
          return;
        }
        setStep(`Confirm the ${money} deposit with your device’s screen lock. It then takes about 10 seconds.`);
        setHash((await api.reserve(id, who.current, deposit)).hash);
      },
      async () => (await statusOf()) === "Reserved",
    ));
    refresh();
  }

  async function giveUp() {
    setDoing("give up");
    setStep(`Confirm with your device’s screen lock. Your ${money} is back in about 10 seconds.`);
    setHash(undefined);
    await follow(() => action.start(
      async () => {
        who.current = me ?? (await signIn());
        setHash((await api.giveUp(id, who.current)).hash);
      },
      async () => (await statusOf()) === "GaveUp",
    ));
    keep();
    refresh();
  }

  /** Needs no passkey: the contract can only pay this guest. */
  async function claim() {
    setDoing("claim");
    setStep(`Your ${money} is back in about 10 seconds.`);
    who.current = attendee;
    await follow(() => action.start(() => api.refund(id, [attendee!]), async () => (await statusOf()) === "Refunded"));
    refresh();
  }

  // The ledger may show the result before the answer arrives. Then there is nothing left to say.
  const state = (view.spot === "held") === (doing !== "save") && action.state;
  // Always there, even empty: a screen reader only reads what changes in a region it already knows.
  const status = (
    <div role="status" className="empty:sr-only">
      {state === "working" && <Notice>{step}</Notice>}
      {state === "confirming" && (
        <Notice>Confirming. The network is slow to answer, so we’re checking. You won’t be charged twice.</Notice>
      )}
      {state === "failed" && <Failure>{action.message}</Failure>}
    </div>
  );
  const lastCall = now > cutoff;
  const others = me && attendee && attendee !== me;
  const whose = others && (
    <Notice>
      This link opened a ticket of another account than the one you’re signed in with.
      <Button look="soft" size="medium" className="mt-3" onClick={onOwn}>Show my own page</Button>
    </Notice>
  );
  // Until then we'd offer a spot to someone who already has one.
  const known = me !== undefined && data.viewer === attendee;

  if (view.spot === "held" && mine && attendee) {
    return (
      <Panel issuing={issuing} onIssued={() => setIssuing(false)}>
        <TicketCard key={attendee} {...{ instance, id, attendee, nickname }} spot={mine.spot} title={event.input.title} when={formatWhen(Number(event.input.starts_at), timezone)}>
        {whose}
        {view.phase === "needs-refunds" ? (
          <Notice tone="warning">
            {event.cancelled ? "The organizer cancelled this event." : "Nobody was checked in at this event."} Your{" "}
            {money} is due back to you.
            {/* An organizer’s own deposit goes back with the others, by the button above. */}
            {!view.isOrganizer && <Button className="mt-3 w-full" onClick={claim} busy={action.busy}>Get my {money} back</Button>}
          </Notice>
        ) : view.phase === "closing" ? (
          <Notice tone="warning">
            You’re not checked in yet. Ask the organizer before {by(closes)}.
            {view.forfeitsAt ? ` After that, your ${money} goes to ${fund}.` : ""}
          </Notice>
        ) : (
          <p className="text-center">Show this at the door and get your {money} back.</p>
        )}
        {calendar}
        </TicketCard>
        {status}
        {view.canGiveUp && !others &&
          (asking ? (
            <div key="question" className="flex flex-col gap-3 border-t border-line pt-4">
              <p ref={question} tabIndex={-1}>Give up spot {mine.spot}? Your {money} comes straight back, and someone else can take the spot.</p>
              <Button look="main" size="medium" onClick={giveUp} busy={action.busy}>Give up my spot</Button>
              <Button look="soft" size="medium" onClick={keep} disabled={action.busy}>Keep my spot</Button>
            </div>
          ) : (
            <div key="opener" className="border-t border-line pt-4">
              <p className="text-sm text-soft">Change of plans? You can give up your spot until {by(cutoff)}.</p>
              <button ref={opener} type="button" className={TEXT_ACTION} onClick={ask}>
                <Undo2 aria-hidden className="size-5" />
                Give up my spot
              </button>
            </div>
          ))}
        {!view.canGiveUp && view.phase === "open" && <p className="text-sm text-soft">This spot can’t be given up anymore.</p>}
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-soft">
          {money} deposit held <span aria-hidden>·</span> <Proof address={attendee} hash={hash} />
        </p>
      </Panel>
    );
  }

  return (
    <Panel>
      {whose}
      {view.spot === "returned" && (
        <div className="flex flex-col gap-4">
          <div className="-mx-5 -mt-5 flex items-center gap-3 bg-floor p-4 sm:-mx-6 sm:-mt-6 sm:px-5">
            <Chair state={mine?.status.tag === "CheckedIn" ? "arrived" : mine?.status.tag === "GaveUp" ? "free" : "marked"} className="size-20 shrink-0 sm:size-26" />
            <h2 className="text-card">{money} returned to you</h2>
          </div>
          <p>
            {mine?.status.tag === "CheckedIn"
              ? "You’re checked in. Thanks for showing up."
              : mine?.status.tag === "GaveUp"
                ? "You gave up your spot."
                : event.cancelled
                  ? "The organizer cancelled this event."
                  : "Nobody was checked in at this event, so everyone got their deposit back."}
          </p>
          <p>
            It’s back in your ShowUp account.{" "}
            <Link className={TEXT_ACTION} href="/events#your-account">Send it to your wallet</Link>
          </p>
          {attendee && <Proof address={attendee} hash={hash} />}
        </div>
      )}
      {view.spot === "missed" && (
        <Notice tone="warning">
          You weren’t checked in by {by(closes)}, so your {money} {event.settled ? "went" : "goes"} to {fund}.
        </Notice>
      )}
      {view.canReserve && next && (
        <OwnSpot fold={view.isOrganizer} open={instance === "fast"}>
          <div className="flex items-center gap-4">
            <Chair state="marked" number={next} className="size-14 shrink-0 rounded-control bg-floor lg:size-18" />
            <h2 className="text-card">Spot {next} is free</h2>
          </div>
          <p>
            Put down {money} to save your spot. Show up and get it back. If you don’t come, it goes to {fund}.
          </p>
          {lastCall && <Notice tone="warning">This spot can’t be given up. It’s too close to the start.</Notice>}
          {status}
          {showFunding && (
            <SaveSteps
              money={money}
              funding={<AddUsdc inStep address={me} needed={deposit} balance={balance} takeFocus={fundingFocus} onFocused={() => setFundingFocus(false)} />}
            />
          )}
          <SaveButton main={!view.isOrganizer} busy={action.busy} ready={known && (!me || funded || (view.isOrganizer && !askedToFund))} money={money} onSave={() => save(enter)} />
          {!showFunding && <UsdcOnStellar />}
          {funded && <p>Your ShowUp account has {formatDollars(balance)}.</p>}
          {newcomer ? (
            <>
              <p className="mt-1 font-semibold">New here? It takes three steps.</p>
              <SaveSteps money={money} />
            </>
          ) : (
            <p className="text-sm text-soft">
              {showFunding
                ? `The button turns on by itself once the USDC arrives. Until you put down the ${money}, someone else can take spot ${next}.`
                : `${me === undefined ? "" : me ? `Your device asks once, to put down ${money}. ` : `Your device asks twice: once to sign in, then to put down ${money}. `}The deposit is paid in testnet USDC from your ShowUp account.`}
            </p>
          )}
          <p className="text-sm text-soft">You can save a spot until the event starts.</p>
          <div className="mt-1 divide-y divide-line border-t border-line *:py-1 [&>:last-child]:pb-0">
            {known && !me && !action.busy && (
              <div><AccountChoice returning={returning} busy={action.busy} onOther={() => save(otherWay)} /></div>
            )}
            <div>
              <Fold title="What’s a passkey account?">
                <p className="text-sm text-soft">
                  There’s no password. Your phone’s screen lock, like Face ID, a fingerprint or a PIN, is your account. If your
                  passkeys sync, as with iCloud Keychain or Google Password Manager, you can sign in on your other devices too.
                  If they don’t, a lost phone means a lost account.
                </p>
              </Fold>
            </div>
            {!lastCall && <p className="pt-3! text-sm text-soft">Change of plans? You can give up your spot until {by(cutoff)}.</p>}
          </div>
        </OwnSpot>
      )}
      {!view.canReserve && view.spot === "none" && (
        <>
          <p className="text-card font-bold tracking-tight">{event.cancelled ? CANCELLED[view.phase] : (CLOSED[view.phase] ?? "Every spot is taken.")}</p>
          {view.phase === "settled" && <Outcome {...{ data, money, fund }} />}
          {view.phase !== "open" && <Proof address={contractIdFor(instance)} />}
          {view.phase === "open" && <p>If someone gives up their spot before {by(cutoff)}, it shows here.</p>}
          {status}
        </>
      )}
    </Panel>
  );
}

/** Organizers rarely take a spot, so theirs waits in a fold. In a demo they are the guest too, and it is open. */
function OwnSpot({ fold, open, children }: { fold: boolean; open: boolean; children: React.ReactNode }) {
  if (!fold) return children;
  return <Fold title="Save a spot for yourself" open={open}><div className="flex flex-col gap-3 pt-3 lg:gap-4">{children}</div></Fold>;
}

/** Where the deposits of a finished event ended up. */
function Outcome({ data: { event, guests }, money, fund }: { data: EventData; money: string; fund: string }) {
  const missed = event.settled ? guests.filter((guest) => guest.status === "Reserved").length : 0;
  const back = guests.length - missed;
  const people = (n: number) => (n === 1 ? "1 guest" : `${n} guests`);
  if (guests.length === 0) return null;
  return (
    <p className="text-soft">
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
  "needs-refunds": "This event is over. Nobody was checked in, so deposits go back to the guests.",
};
const CANCELLED: typeof CLOSED = {
  "needs-refunds": "This event isn’t happening. Deposits go back to the guests.",
  cancelled: "The organizer cancelled this event. Every deposit is back with its guest.",
};

function Panel({ children, issuing = false, onIssued }: { children: React.ReactNode; issuing?: boolean; onIssued?: () => void }) {
  return (
    <section
      id="your-spot"
      tabIndex={-1}
      aria-label="Your spot"
      className={`${CARD} flex flex-col gap-3 overflow-hidden lg:gap-4 ${issuing ? "animate-issue" : ""}`}
      onAnimationEnd={(e) => e.target === e.currentTarget && onIssued?.()}
      // React has no onAnimationCancel. A page Next hides mid-way would otherwise play it again when shown.
      ref={(el) => {
        if (!el || !onIssued) return;
        const cancelled = (e: Event) => e.target === el && onIssued();
        el.addEventListener("animationcancel", cancelled);
        return () => el.removeEventListener("animationcancel", cancelled);
      }}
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
  if (!usePasskeys()) return <NoPasskeys what="save a spot" />;
  return (
    <Button look={main ? "main" : "soft"} icon={Fingerprint} className="w-full" onClick={onSave} busy={busy} disabled={!ready}>
      {busy ? "Saving your spot" : `Save my spot, ${money}`}
    </Button>
  );
}
