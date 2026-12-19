"use client";

import { Check, Copy, ScanLine } from "lucide-react";
import { useState } from "react";
import { closeEvent } from "@/lib/client/close-event";
import { showup } from "@/lib/client/showup";
import type { Instance } from "@/lib/config";
import { type describe, graceEnds } from "@/lib/event-view";
import { formatDollars } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { useFollow, useQuestion } from "./focus";
import { Button, ButtonLink, CARD, Field, Notice } from "./ui";
import { useAction } from "./useAction";
import type { EventData } from "./useEvent";

export function OrganizerPanel({
  instance, id, data, view, refresh,
}: {
  instance: Instance;
  id: number;
  data: EventData;
  view: ReturnType<typeof describe>;
  refresh: () => void;
}) {
  const { event, config, guests } = data;
  const action = useAction();
  const { asking, question, opener, ask, keep } = useQuestion();
  const follow = useFollow("your-event", event.cancelled);
  const [returning, setReturning] = useState(false);
  const [copied, setCopied] = useState(false);
  const { capacity, deposit, starts_at, timezone } = event.input;
  const money = formatDollars(deposit);
  const at = (unix: number) => formatWhen(unix, timezone);
  const closes = graceEnds(event, config);
  const waiting = guests.filter((guest) => guest.status === "Reserved");
  const link = `${location.origin}/e/${instance}/${id}`;

  async function cancel() {
    const api = showup(instance);
    const cancelled = await follow(() => action.start(
      () => api.cancel(id),
      async () => (await api.event(id))?.cancelled === true,
    ));
    refresh();
    if (!cancelled) return;
    setReturning(true);
    // If this stops halfway, anyone can finish it from this page.
    await closeEvent(api, id).catch(() => {});
    setReturning(false);
    refresh();
  }

  return (
    <section id="your-event" tabIndex={-1} aria-label="Your event" className={`${CARD} flex flex-col gap-5`}>
      <h2 className="text-xl">You’re the organizer</h2>
      <dl className="grid grid-cols-3 gap-3">
        {[
          ["Spots taken", `${event.held + event.checked_in} of ${capacity}`],
          ["Arrived", String(event.checked_in)],
          ["Held", formatDollars(deposit * BigInt(event.held))],
        ].map(([name, value]) => (
          <div key={name} className="flex flex-col-reverse justify-end">
            <dt className="text-sm text-soft">{name}</dt>
            <dd className="text-xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <div role="status" className="empty:sr-only">
        {event.cancelled && (
          <Notice tone="warning">
            {returning
              ? `Event cancelled. Returning ${waiting.length === 1 ? "1 deposit" : `${waiting.length} deposits`}.`
              : event.held > 0
                ? `Event cancelled. ${event.held} deposits still have to go back.`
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

      {view.canCancel && (
        <>
          {view.canCheckIn ? (
            <ButtonLink href={`/door/${instance}/${id}`} icon={ScanLine}>Check people in</ButtonLink>
          ) : (
            <p className="text-soft">Check-in opens {at(Number(starts_at) - 7_200)}.</p>
          )}
          {view.phase === "open" && (
            <Field label="Link for your guests" hint={<span role="status">{copied ? "Copied." : ""}</span>}>
              {(control) => (
                <div className="flex gap-2">
                  <input {...control} readOnly value={link} className={`${control.className} truncate text-soft`} onFocus={(e) => e.target.select()} />
                  <Button look="quiet" size="medium" icon={copied ? Check : Copy} onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true), () => {})}>
                    Copy
                  </Button>
                </div>
              )}
            </Field>
          )}
        </>
      )}

      <div role="status" className="empty:sr-only">
        {action.state === "working" && <Notice>Confirm with your device’s screen lock. It then takes about 10 seconds.</Notice>}
        {action.state === "confirming" && <Notice>Confirming. The network is slow to answer, so we’re checking.</Notice>}
        {action.state === "failed" && (
          <Notice tone="problem">{action.message}</Notice>
        )}
      </div>
      {view.canCancel && (asking ? (
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <p ref={question} tabIndex={-1}>
            Cancel this event? Everyone gets their {money} back, and nobody can save a spot anymore. This can’t be
            undone.
          </p>
          <Button look="dark" size="medium" onClick={cancel} busy={action.busy}>Cancel the event</Button>
          <Button look="quiet" size="medium" onClick={keep} disabled={action.busy}>Keep the event</Button>
        </div>
      ) : (
        <Button ref={opener} look="danger" size="medium" className="-ml-4 self-start" onClick={ask}>Cancel event</Button>
      ))}
    </section>
  );
}
