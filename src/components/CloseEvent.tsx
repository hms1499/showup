"use client";

import { closeEvent } from "@/lib/client/close-event";
import { showup } from "@/lib/client/showup";
import type { Instance } from "@/lib/config";
import { type describe, graceEnds } from "@/lib/event-view";
import { formatDollars } from "@/lib/money";
import { useFollow } from "./focus";
import { Button, CARD, Failure } from "./ui";
import { useAction } from "./useAction";
import type { EventData } from "./useEvent";

/** The ledger's clock runs a few seconds behind ours. */
const LEDGER_LAG_SECS = 7;

/** Anyone may finish an event, so deposits never depend on the organizer or on this app. */
export function CloseEvent({
  instance, id, data, view, now, refresh, inGuide = false, inCard = false,
}: {
  instance: Instance;
  id: number;
  data: EventData;
  view: ReturnType<typeof describe>;
  now: number;
  refresh: () => void;
  /** In the demo guide, whose step is the card and the title already. */
  inGuide?: boolean;
  /** In the organizer's card, which has just said what this does. */
  inCard?: boolean;
}) {
  const action = useAction();
  const follow = useFollow(inCard ? "your-event" : "your-spot", view.phase);
  const { event, config } = data;
  const settling = view.phase === "needs-settling";
  if (!settling && view.phase !== "needs-refunds") return null;
  // A guest gets their own deposit first, from their ticket. The rest shows here afterwards.
  if (view.spot === "held" && !view.isOrganizer) return null;

  const money = formatDollars(event.input.deposit);
  const total = formatDollars(event.input.deposit * BigInt(event.held));
  const fund = config.funds[event.input.fund]?.name ?? "the event’s fund";
  const tooSoon = !event.cancelled && now < graceEnds(event, config) + LEDGER_LAG_SECS;
  const several = event.held > 1;

  async function close() {
    const api = showup(instance);
    await follow(() => action.start(
      () => closeEvent(api, id),
      async () => (await api.event(id))?.held === 0,
    ));
    refresh();
  }

  return (
    <div id="close-event" className={`flex flex-col gap-4 ${inCard ? "" : `items-start ${inGuide ? "" : CARD}`}`}>
      {!inGuide && !inCard && <h2 className="text-card">{settling ? "Close this event" : "Return the deposits"}</h2>}
      {!inCard && <p className="max-w-prose text-soft">
        {settling
          ? `${several ? `${event.held} guests weren’t` : "1 guest wasn’t"} checked in. Closing the event sends their ${total} to ${fund}. Anyone can do this.`
          : `${several ? `${event.held} deposits of ${money} are` : `1 deposit of ${money} is`} due back. Anyone can send ${several ? "them" : "it"}.`}
      </p>}
      <Button onClick={close} busy={action.busy} disabled={tooSoon}>
        {action.busy ? "Working on it" : settling ? "Close this event" : several ? "Return all deposits" : "Return the deposit"}
      </Button>
      <div role="status" className="empty:sr-only">
        {action.busy && <p>This takes about 10 seconds.</p>}
        {action.state === "failed" && <Failure>{action.message}</Failure>}
      </div>
      {inCard && <p className="text-sm text-soft">Anyone can do this, not only you.</p>}
    </div>
  );
}
