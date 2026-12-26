"use client";

import { ArrowLeft, Camera, Check, KeyRound, List, RefreshCw, ScanLine, UserPlus } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { createPendingCheckIns } from "@/lib/client/door-pending";
import { createDoorQueue, type DoorGuest, judge } from "@/lib/client/door-queue";
import { doorLink, loadDoorKey, loadOwed, saveDoorKey, saveOwed, takeDoorKeyFromLink } from "@/lib/client/door-store";
import { pretendGuests } from "@/lib/client/pretend-guests";
import { showup } from "@/lib/client/showup";
import { contractIdFor, type Instance } from "@/lib/config";
import { createDoorKey, type DoorKey, returningLabel, signDoor } from "@/lib/door";
import { describe, graceEnds } from "@/lib/event-view";
import { formatDollars } from "@/lib/money";
import { ageLabel, formatWhen } from "@/lib/time";
import { useAccount } from "./Account";
import { Copied, useCopy } from "./Copied";
import { Dead, EventLoading, EventMissing, EventOffline } from "./EventStates";
import { useFollow, useQuestion } from "./focus";
import { GuestList } from "./GuestList";
import { Chair, Room } from "./Room";
import { Scanner } from "./Scanner";
import { Button, CARD, CHOICE, CHOICE_BAR, Notice, TEXT_ACTION } from "./ui";
import { useAction } from "./useAction";
import { type EventData, useEvent, useNow } from "./useEvent";

type Path = { instance: Instance; id: number };
type Follow = ReturnType<typeof useFollow>;

export function DoorPage({ instance, id }: Path) {
  const { me } = useAccount();
  const { data, offline, refresh } = useEvent(instance, id, undefined);
  // A new key replaces everything on this page, the button that asked for it included.
  const follow = useFollow("at-the-door", String(data?.event.door_key));
  // Read after the link's key is stored, which has to happen in the browser.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const take = () => {
      try {
        takeDoorKeyFromLink(window.location, window.history);
      } catch {
        // Storage is blocked. The page then explains that this device has no key.
      }
    };
    take();
    void Promise.resolve().then(() => setReady(true));
    // A link pasted into this tab changes only the part after the #, so nothing loads.
    const pasted = () => { take(); refresh(); };
    window.addEventListener("hashchange", pasted);
    return () => window.removeEventListener("hashchange", pasted);
  }, [refresh]);

  if (data === null) return <EventMissing />;
  if (!data && offline) return <EventOffline retry={refresh} />;
  if (!data || !ready) return <EventLoading />;
  const doorKey = loadDoorKey(data.event.door_key);
  const organizer = me === data.event.organizer;
  if (!doorKey) return <NoKey {...{ instance, id, refresh, organizer, follow }} signedOut={me === null} />;
  // A replaced key starts a new desk, because the old one signs with the old key.
  return <Desk key={String(doorKey.publicKey)} {...{ instance, id, data, refresh, offline, doorKey, me, organizer, follow }} />;
}

/** Give this device a new key. Every older door link stops working. */
function useNewDoorKey({ instance, id, refresh, follow }: Path & { refresh: () => void; follow: Follow }) {
  const action = useAction();
  const [key] = useState(createDoorKey);

  async function setUp() {
    const api = showup(instance);
    await follow(() => action.start(
      async () => {
        saveDoorKey(key);
        await api.rotateDoorKey(id, key.publicKey);
      },
      async () => String((await api.event(id))?.door_key) === String(key.publicKey),
    ));
    refresh();
  }
  return { action, setUp };
}

function NoKey({
  instance, id, refresh, organizer, signedOut, follow,
}: Path & { refresh: () => void; organizer: boolean; signedOut: boolean; follow: Follow }) {
  const { action, setUp } = useNewDoorKey({ instance, id, refresh, follow });
  const { signIn } = useAccount();
  const [problem, setProblem] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  // The Sign in button goes away once signed in, so the keyboard moves to the page that replaces it.
  const followSignIn = useFollow("no-key", signedOut);
  const back = <Link className={TEXT_ACTION} href={`/e/${instance}/${id}`}>Back to the event</Link>;

  if (!organizer) {
    return (
      <Dead
        icon={KeyRound}
        title="This device can’t check people in"
        id="no-key"
        action={
          <>
            {signedOut && (
              <>
                <Button
                  busy={signingIn}
                  onClick={async () => {
                    setSigningIn(true);
                    const done = await followSignIn(() => signIn().then(() => true, () => false));
                    setSigningIn(false);
                    setProblem(done ? "" : "We couldn’t sign you in. Try again.");
                  }}
                >
                  Sign in
                </Button>
                <p role="status" className="font-semibold text-alert empty:sr-only">{problem}</p>
              </>
            )}
            {back}
          </>
        }
      >
        {signedOut
          ? "If you’re the organizer, sign in. If you’re helping, ask the organizer for the door link. An older link stops working when they make a new one."
          : "Ask the organizer for the door link. An older link stops working when they make a new one."}
      </Dead>
    );
  }
  return (
    <Dead
      icon={KeyRound}
      title="Set up this device"
      id="no-key"
      action={
        <>
          <Button onClick={setUp} busy={action.busy}>{action.busy ? "Setting up" : "Set up this device"}</Button>
          <p role="status" className={action.state === "failed" ? "font-semibold text-alert" : "text-soft"}>
            {action.state === "failed" ? action.message : action.busy ? "This takes about 10 seconds." : ""}
          </p>
          {back}
        </>
      }
    >
      This event’s door key is on the device you created it on. Open the event there and choose Open check-in on my
      phone. Or set up this device: confirm once with your screen lock to make a new key. Other devices at the door
      stop working until you send them the new door link.
    </Dead>
  );
}

function Desk({
  instance, id, data, refresh, offline, doorKey, me, organizer, follow,
}: Path & {
  data: EventData;
  refresh: () => void;
  offline: boolean;
  doorKey: DoorKey;
  me: string | null | undefined;
  organizer: boolean;
  follow: Follow;
}) {
  const { event, config, guests } = data;
  const now = useNow();
  const view = describe(event, undefined, undefined, now, config);
  const money = formatDollars(event.input.deposit);
  const api = showup(instance);
  const [queue] = useState(() =>
    createDoorQueue(
      (address) => api.checkIn(id, address, signDoor(doorKey, contractIdFor(instance), id, address)),
      async (address) => (await api.reservation(id, address))?.status.tag === "CheckedIn",
      (owed) => saveOwed(instance, id, owed),
    ),
  );
  // Go on with the deposits that weren't back when this page was last closed.
  useEffect(() => loadOwed(instance, id).forEach(queue.add), [instance, id, queue]);
  const [names] = useState(
    () => new Map(instance === "fast" ? pretendGuests(id).map((address) => [address, "Simulated guest"]) : []),
  );
  const [pending] = useState(() => createPendingCheckIns(4000, (guest) => admitRef.current(guest)));
  // Leaving or hiding the page must not lose a check-in that is still waiting.
  useEffect(() => {
    // Closing the tab inside the wait: the check-in goes to the queue, which keeps it for the next visit.
    window.addEventListener("pagehide", pending.flush);
    const warn = (e: BeforeUnloadEvent) => pending.size() > 0 && e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("pagehide", pending.flush);
      window.removeEventListener("beforeunload", warn);
      pending.flush();
    };
  }, [pending]);
  const items = useSyncExternalStore(queue.subscribe, queue.get, queue.get);
  const returning = items.filter((item) => item.state === "returning").length;
  const failed = items.filter((item) => item.state === "failed").sort((a, b) => a.spot - b.spot);
  const [latest, setLatest] = useState<string>();
  // When the newest result arrived. Age comes from the clock, never a counter: a hidden page keeps its state.
  const [shownAt, setShownAt] = useState(0);
  const [, tick] = useState(0);
  const age = Date.now() - shownAt;
  const every = age < 60_000 ? 1_000 : 60_000;
  useEffect(() => {
    if (!shownAt) return;
    const timer = setInterval(() => tick((n) => n + 1), every);
    return () => clearInterval(timer);
  }, [shownAt, every]);
  const [problem, setProblem] = useState("");
  // Before the doors open there is nothing to scan, only guests to see.
  const [screen, setScreen] = useState<"camera" | "list">(view.canCheckIn ? "camera" : "list");
  const [camera, setCamera] = useState<"unset" | "on" | "blocked">("unset");
  const { copied, copy } = useCopy();
  const list = useRef<HTMLElement>(null);
  const result = useRef<HTMLDivElement>(null);

  // A phone at the door wants the camera straight away. A computer asks first.
  useEffect(() => {
    if (!window.matchMedia("(min-width: 64rem)").matches) {
      void Promise.resolve().then(() => setCamera((now) => (now === "unset" ? "on" : now)));
    }
  }, []);

  // Closing the page now would leave deposits unreturned.
  useEffect(() => {
    if (returning === 0) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [returning]);

  useEffect(() => {
    if (items.length > 0 && returning === 0) refresh();
  }, [items.length, returning, refresh]);

  const admitRef = useRef(admit);
  useEffect(() => { admitRef.current = admit; });

  // Every refusal starts its own clock and buzzes twice.
  function refuse(message: string) {
    flushSync(() => {
      setShownAt(Date.now());
      setProblem(message);
    });
    // On a phone it stands above the list, where a ticket may just have been pasted.
    result.current?.scrollIntoView({ block: "nearest" });
    navigator.vibrate?.([80, 60, 80]);
  }

  function admit(guest: DoorGuest) {
    queue.add(guest);
    setLatest(guest.address);
    setShownAt(Date.now());
    setProblem("");
    navigator.vibrate?.(50);
  }

  async function take(text: string) {
    const verdict = await judge(text, { instance, id }, guests, (attendee) => api.reservation(id, attendee));
    if (!verdict.ok) return refuse(verdict.message);
    // The ledger doesn't know yet about people we let in a moment ago.
    const known = queue.get().find((item) => item.address === verdict.guest.address);
    if (known && known.state !== "failed") {
      return refuse(`Spot ${verdict.guest.spot} is already checked in.`);
    }
    pending.drop(verdict.guest.address);
    admit(verdict.guest);
  }

  /** The bar works from anywhere on the page, so what it shows comes into view. */
  function show(next: "camera" | "list") {
    flushSync(() => setScreen(next));
    if (next === "list") list.current?.scrollIntoView();
    else window.scrollTo({ top: 0 });
  }

  const arrived = new Set(guests.filter((g) => g.status === "CheckedIn").map((g) => g.spot));
  for (const item of items) if (item.state !== "failed") arrived.add(item.spot);
  const spots = new Set(guests.map((guest) => guest.spot));
  const newest = items.find((item) => item.address === latest);
  const refusal = problem ? true : newest?.state === "failed";
  const at = (unix: number) => formatWhen(unix, event.input.timezone);

  return (
    <main
      // Whatever the keyboard or a script scrolls to stops above the bar.
      className="page flex flex-1 flex-col gap-x-8 gap-y-5 max-lg:[&_:is(a,button,input,li)]:scroll-mb-28 lg:grid lg:grid-cols-2 lg:content-start lg:items-start lg:pt-2 lg:pb-16"
    >
      <div className="lg:col-span-2">
        <Link className={`${TEXT_ACTION} text-sm`} href={`/e/${instance}/${id}`}>
          <ArrowLeft aria-hidden className="size-4" />
          Back to the event
        </Link>
        <h1 className="text-section">{event.input.title}</h1>
        {/* The link opens this page on a phone that may belong to anyone, so say whose account it uses. */}
        {me !== undefined && !organizer && (
          <p className="mt-2 text-soft">
            You’re checking people in with the organizer’s link.{me && " You’re still signed in to your own account."}
          </p>
        )}
      </div>
      {!view.canCheckIn && (
        <div className="lg:col-span-2">
          <Notice tone="warning">
            {event.cancelled
              ? "This event was cancelled, so there’s nobody to check in."
              : now > graceEnds(event, config)
                ? `Check-in closed at ${at(graceEnds(event, config))}.`
                : `Check-in opens ${at(Number(event.input.starts_at) - 7_200)}.`}
          </Notice>
        </div>
      )}

      <section id="at-the-door" tabIndex={-1} aria-label="At the door" className={`${CARD} flex min-w-0 flex-col gap-5`}>
        {view.canCheckIn && camera === "on" && (
          <div className={screen === "camera" ? "" : "hidden lg:block"}>
            <Scanner onScan={take} onBlocked={() => { setCamera("blocked"); setScreen("list"); }} />
          </div>
        )}
        {view.canCheckIn && camera !== "on" && (
          <Button look="soft" className="max-lg:hidden" icon={Camera} onClick={() => setCamera("on")}>
            Scan with this computer’s camera
          </Button>
        )}
        {camera === "blocked" && <Notice>The camera isn’t available. Allow it for this site and scan again, or use the guest list.</Notice>}
        <div ref={result} role="status" aria-live="assertive" className="empty:sr-only">
          {(problem || newest) && (
            <div
              key={problem || newest?.address}
              className={`flex items-center gap-4 rounded-control p-3 ${
                age >= 3_000 ? "border border-line bg-white" : refusal ? "bg-alert text-white" : "bg-ink text-white"
              }`}
            >
              {problem ? (
                <strong className="text-card">{problem}</strong>
              ) : (
                newest && (
                  <>
                    <div className="shrink-0 rounded-control bg-floor p-1">
                      <Chair state={newest.state === "failed" ? "taken" : "here"} number={newest.spot} lively className="size-20" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-card font-bold tracking-tight [overflow-wrap:anywhere] sm:text-section">
                        {newest.name || `Spot ${newest.spot}`} is here
                      </p>
                      <p className="mt-1 font-semibold">
                        {newest.name && `Spot ${newest.spot}. `}
                        {newest.state === "returned"
                          ? `${money} returned`
                          : newest.state === "returning"
                            ? `Returning ${money}`
                            : newest.message}
                      </p>
                    </div>
                  </>
                )
              )}
              {age >= 3_000 && <p aria-hidden className="ml-auto shrink-0 text-sm text-soft tabular-nums">{ageLabel(age)}</p>}
            </div>
          )}
        </div>
        {/* The card above is about the last guest only, and on a phone the list is out of sight. */}
        <div role="status" className="empty:sr-only">
          {failed.length > 0 && (
            <Notice tone="problem">
              <p>
                {failed.length === 1 ? "1 deposit isn’t back yet: spot " : `${failed.length} deposits aren’t back yet: spots `}
                {failed.map((item) => item.spot).join(", ")}.
              </p>
              <Button look="soft" size="medium" icon={RefreshCw} className="mt-3" onClick={() => {
                document.getElementById("at-the-door")?.focus({ preventScroll: true });
                failed.forEach(queue.add);
              }}>
                Try again
              </Button>
            </Notice>
          )}
        </div>
        {/* The room fills up as people come in: beside the count on a phone, under it on a computer. Beside a phone's list the count is enough. */}
        <div className="flex items-center gap-5 lg:flex-col lg:items-stretch">
          <div className="lg:flex lg:flex-wrap lg:items-baseline lg:justify-between lg:gap-x-6">
            <p className="text-section font-bold tracking-tight tabular-nums">{arrived.size} of {guests.length} arrived</p>
            <p role="status" className="text-sm text-soft tabular-nums empty:sr-only max-lg:mt-1">{returningLabel(returning)}</p>
          </div>
          <div className={`@container w-36 shrink-0 max-lg:order-first lg:w-full ${screen === "list" ? "max-lg:hidden" : ""}`}>
            <Room
              title={event.input.title}
              capacity={event.input.capacity}
              stateOf={(spot) => (arrived.has(spot) ? "here" : spots.has(spot) ? "taken" : "free")}
              label={`Seat map. ${arrived.size} of ${guests.length} arrived.`}
              lively
            />
          </div>
        </div>
        <div role="status" className="empty:sr-only">
          {offline && <Notice tone="problem">Can’t reach the network. Keep this page open.</Notice>}
        </div>
      </section>

      {/* On a phone, within reach of a thumb. It ends with the page's content, so it never covers the last guest. */}
      <div className="sticky bottom-0 z-1 order-last -mx-5 mt-auto border-t border-line bg-canvas px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <div role="group" aria-label="At the door, show" className={CHOICE_BAR}>
          <button type="button" className={CHOICE} aria-pressed={screen === "camera"} onClick={() => {
            show("camera");
            // It may have been refused before, and allowed since.
            if (view.canCheckIn) setCamera("on");
          }}>
            <ScanLine aria-hidden className="size-5" />
            Scan
          </button>
          <button type="button" className={CHOICE} aria-pressed={screen === "list"} onClick={() => show("list")}>
            <List aria-hidden className="size-5" />
            Guest list
          </button>
        </div>
      </div>

      <section ref={list} aria-label="Guest list" className={`scroll-mt-3 ${CARD} min-w-0 flex-col gap-5 ${screen === "list" ? "flex" : "hidden lg:flex"}`}>
        <GuestList {...{ guests, items, names, money }} closed={!view.canCheckIn} pending={pending} onTicket={take} />
        <div className="border-t border-line pt-3">
          <Button
            look="soft"
            size="medium"
            icon={copied ? Check : UserPlus}
            onClick={() => void copy(doorLink(location.origin, instance, id, doorKey))}
          >
            Copy a door link for a helper
          </Button>
          <p role="status" className="text-sm text-soft">
            <Copied
              copied={copied}
              text={copied === false ? doorLink(location.origin, instance, id, doorKey) : ""}
              done="Copied. Whoever has this link can check guests in, so send it only to people helping you."
            />
          </p>
          {organizer && view.canCheckIn && <ReplaceLink {...{ instance, id, refresh, follow }} waiting={returning > 0} />}
        </div>
      </section>
    </main>
  );
}

/** For a door link that reached the wrong person, or a helper's lost phone. */
function ReplaceLink({ waiting, ...door }: Path & { refresh: () => void; follow: Follow; waiting: boolean }) {
  const { action, setUp } = useNewDoorKey(door);
  const { asking, question, opener, ask, keep } = useQuestion();
  if (!asking) {
    return (
      <Button ref={opener} look="soft" size="medium" className="mt-3" icon={RefreshCw} onClick={ask}>
        Replace the door link
      </Button>
    );
  }
  return (
    <div className="mt-3 flex flex-col gap-3">
      <p ref={question} tabIndex={-1}>Replace the door link? Links you sent before stop working, and your helpers need the new one.</p>
      <Button look="main" size="medium" onClick={setUp} busy={action.busy} disabled={waiting}>Replace the door link</Button>
      <Button look="soft" size="medium" onClick={keep} disabled={action.busy}>Keep the current link</Button>
      <p role="status" className={action.state === "failed" ? "font-semibold text-alert" : "text-sm text-soft"}>
        {action.state === "failed"
          ? action.message
          : action.busy
            ? "Confirm with your device’s screen lock. It then takes about 10 seconds."
            : waiting
              ? "Wait until every deposit is returned."
              : ""}
      </p>
    </div>
  );
}
