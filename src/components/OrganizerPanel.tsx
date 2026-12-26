"use client";

import { Check, Copy, List, QrCode as QrIcon, ScanLine, Share2, Smartphone } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { closeEvent } from "@/lib/client/close-event";
import { doorLink, loadDoorKey } from "@/lib/client/door-store";
import { showup } from "@/lib/client/showup";
import type { Instance } from "@/lib/config";
import { returningLabel } from "@/lib/door";
import { type describe, DOORS_OPEN_EARLY_SECS, graceEnds } from "@/lib/event-view";
import { formatDollars } from "@/lib/money";
import { organizerSteps } from "@/lib/organizer-steps";
import { formatDeadline, formatWhen } from "@/lib/time";
import { CloseEvent } from "./CloseEvent";
import { Copied, useCopy } from "./Copied";
import { useFollow, useQuestion } from "./focus";
import { QrCode } from "./QrCode";
import { NowNext, Track } from "./Steps";
import { Button, ButtonLink, CARD, Failure, Field, Notice } from "./ui";
import { useAction } from "./useAction";
import type { EventData } from "./useEvent";

export function OrganizerPanel({
  instance, id, data, view, now, refresh,
}: {
  instance: Instance;
  id: number;
  data: EventData;
  view: ReturnType<typeof describe>;
  now: number;
  refresh: () => void;
}) {
  const { event, config, guests } = data;
  const action = useAction();
  const { asking, question, opener, ask, keep } = useQuestion();
  const follow = useFollow("your-event", event.cancelled);
  const [returning, setReturning] = useState(false);
  const { copied, copy } = useCopy();
  // false on the server and during hydration, so the markup matches
  const canShare = useSyncExternalStore(() => () => {}, () => typeof navigator.share === "function", () => false);
  const { capacity, deposit, starts_at, timezone } = event.input;
  const money = formatDollars(deposit);
  const at = (unix: number) => formatWhen(unix, timezone);
  const closes = graceEnds(event, config);
  const by = (unix: number) => formatDeadline(unix, timezone, Intl.DateTimeFormat().resolvedOptions().timeZone);
  // The demo guide shows its own steps.
  const steps = instance === "live" ? organizerSteps({
    event, view, fund: config.funds[event.input.fund]?.name ?? "the event’s fund",
    doorsAt: by(Number(starts_at) - DOORS_OPEN_EARLY_SECS), startsAt: by(Number(starts_at)), closesAt: by(closes),
  }) : undefined;
  const waiting = guests.filter((guest) => guest.status === "Reserved");
  const link = `${location.origin}/e/${instance}/${id}`;
  // Only the device that made the event holds the key.
  const doorKey = loadDoorKey(event.door_key);
  const [phoneDoor, setPhoneDoor] = useState(false);
  const code = useRef<HTMLDivElement>(null);
  const phoneOpener = useRef<HTMLButtonElement>(null);
  /** The pressed button goes away, so the keyboard moves to what takes its place. */
  function showDoor(to: boolean) {
    flushSync(() => setPhoneDoor(to));
    (to ? code : phoneOpener).current?.focus({ preventScroll: true });
  }

  async function cancel() {
    const api = showup(instance);
    const cancelled = await follow(() => action.start(
      () => api.cancel(id),
      async () => (await api.event(id))?.cancelled === true,
    ));
    if (cancelled) setReturning(true);
    refresh();
    if (!cancelled) return;
    // If this stops halfway, anyone can finish it from this page.
    await closeEvent(api, id).catch(() => {});
    setReturning(false);
    refresh();
  }

  const share = view.phase === "open" && (
    <Field key="share" label="Link for your guests" hint={<span role="status"><Copied copied={copied} text={link} /></span>}>
      {(control) => (
        <div className="flex gap-2">
          <input {...control} readOnly value={link} className={`${control.className} truncate text-soft`} onFocus={(e) => e.target.select()} />
          <Button look={view.canCheckIn ? "soft" : "main"} size="medium" icon={copied ? Check : Copy} onClick={() => void copy(link)}>
            Copy
          </Button>
          {canShare && (
            <Button look="soft" size="medium" icon={Share2} onClick={() => navigator.share({ title: event.input.title, url: link }).catch(() => {})}>
              Share
            </Button>
          )}
        </div>
      )}
    </Field>
  );
  // In a demo the guide has the solid button. Without the key and before the doors open there is nothing to press.
  const door = (view.canCheckIn || doorKey) && (
    <div key="door" className={`flex flex-col gap-5 ${share && !view.canCheckIn ? "border-t border-line pt-5" : ""}`}>
      {view.canCheckIn ? (
        <ButtonLink href={`/door/${instance}/${id}`} look={instance === "fast" ? "soft" : "main"} icon={ScanLine}>Check people in</ButtonLink>
      ) : (
        // Without the key that page offers a new one, which would shut out the other devices.
        doorKey && guests.length > 0 && (
          <ButtonLink href={`/door/${instance}/${id}`} look="soft" size="medium" icon={List}>See your guests</ButtonLink>
        )
      )}
      {doorKey && (phoneDoor ? (
        <div className="flex flex-col gap-3">
          <div ref={code} tabIndex={-1} className="mx-auto w-full max-w-72" data-testid="door-link" data-link={doorLink(location.origin, instance, id, doorKey)}>
            <QrCode text={doorLink(location.origin, instance, id, doorKey)} label="Code that opens check-in on your phone" />
          </div>
          <p className="text-center">Scan this with your phone’s camera. Your phone becomes the door, and this device keeps working too.</p>
          <p className="text-center text-sm text-soft">The code holds the door key. It can only return deposits to guests.</p>
          <Button look="soft" size="medium" icon={QrIcon} onClick={() => showDoor(false)}>Hide the code</Button>
        </div>
      ) : (
        <Button ref={phoneOpener} look="soft" size="medium" icon={Smartphone} onClick={() => showDoor(true)}>Open check-in on my phone</Button>
      ))}
    </div>
  );

  const numbers = (
    <dl key="numbers" className="grid grid-cols-3 gap-3">
      {[
        ["Spots taken", `${guests.length} of ${capacity}`],
        ["Arrived", String(event.checked_in)],
        ["In contract", formatDollars(deposit * BigInt(event.held))],
      ].map(([name, value]) => (
        <div key={name} className="flex flex-col-reverse justify-end">
          <dt className="text-sm text-soft">{name}</dt>
          <dd className="text-card font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <section id="your-event" tabIndex={-1} aria-label="Your event" className={`${CARD} flex flex-col gap-5`}>
      <h2 className="text-card">You’re the organizer</h2>
      {steps && <Track step={steps.step} />}
      {steps?.now && steps.next && <NowNext now={steps.now} next={steps.next} />}
      {steps && <CloseEvent {...{ instance, id, data, view, now, refresh }} inCard />}

      <div role="status" className="empty:sr-only">
        {event.cancelled && (
          <Notice tone="warning">
            {returning && event.held > 0
              ? `Event cancelled. ${returningLabel(event.held)}.`
              : event.held > 0
                ? `Event cancelled. ${event.held === 1 ? "1 deposit still has" : `${event.held} deposits still have`} to go back.`
                : "Event cancelled. Every deposit is back with its guest."}
          </Notice>
        )}
      </div>
      {view.phase === "closing" && waiting.length > 0 && (
        <Notice tone="warning">
          {event.checked_in > 0 ? (
              <p>
                <strong>
                  {waiting.length === 1 ? "1 person is" : `${waiting.length} people are`} not checked in and will lose
                  their deposit at {at(closes)}.
                </strong>{" "}
                If someone was there, check them in now: spot {waiting.map((guest) => guest.spot).join(", ")}.
              </p>
            ) : (
              <p>Nobody is checked in. If that’s still so at {at(closes)}, everyone gets their deposit back.</p>
            )}
        </Notice>
      )}

      {/* Until the doors open the link is what counts. After that, the people in front of them. */}
      {view.canCancel ? (view.canCheckIn ? [door, share, numbers] : [share, numbers, door]) : numbers}

      <div role="status" className="empty:sr-only">
        {action.state === "working" && <Notice>Confirm with your device’s screen lock. It then takes about 10 seconds.</Notice>}
        {action.state === "confirming" && <Notice>Confirming. The network is slow to answer, so we’re checking.</Notice>}
        {action.state === "failed" && (
          <Failure>{action.message}</Failure>
        )}
      </div>
      {view.canCancel && (asking ? (
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <p ref={question} tabIndex={-1}>
            Cancel this event? Everyone gets their {money} back, and nobody can save a spot anymore. This can’t be
            undone.
          </p>
          <Button look="main" size="medium" onClick={cancel} busy={action.busy}>Cancel the event</Button>
          <Button look="soft" size="medium" onClick={keep} disabled={action.busy}>Keep the event</Button>
        </div>
      ) : (
        <Button ref={opener} look="danger" size="medium" className="-ml-4 self-start" onClick={ask}>Cancel event</Button>
      ))}
    </section>
  );
}
