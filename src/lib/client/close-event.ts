import { nobodyPays } from "../errors";
import { graceEnds } from "../event-view";
import type { showup } from "./showup";

type Api = Pick<ReturnType<typeof showup>, "event" | "config" | "attendees" | "refund" | "settle">;
const BATCH = 50;

/**
 * Finish an event: send no-show deposits to the fund, or everyone's back if it
 * was cancelled or nobody came. Anyone may do this, and doing it twice is harmless.
 */
export async function closeEvent(
  api: Api,
  eventId: number,
  now = Date.now() / 1000,
): Promise<{ settled: boolean; refunded: number }> {
  const [event, config] = await Promise.all([api.event(eventId), api.config()]);
  const nothing = { settled: false, refunded: 0 };
  if (!event || event.held === 0) return nothing;
  if (!event.cancelled && now <= graceEnds(event, config)) return nothing;
  if (!event.cancelled && event.checked_in > 0) {
    await api.settle(eventId);
    return { settled: true, refunded: 0 };
  }

  const owed = (await api.attendees(eventId, event.input.capacity))
    .filter((guest) => guest.status === "Reserved")
    .map((guest) => guest.address);
  let refunded = 0;
  let problem: unknown;
  for (let i = 0; i < owed.length; i += BATCH) {
    const batch = owed.slice(i, i + BATCH);
    try {
      refunded += await api.refund(eventId, batch);
    } catch (error) {
      if (nobodyPays(error)) throw error;
      // Someone in here can't be paid, or it timed out. Guests already paid are
      // skipped by the contract, so going one by one is safe.
      for (const guest of batch) {
        try {
          refunded += await api.refund(eventId, [guest]);
        } catch (reason) {
          problem = reason;
        }
      }
    }
  }
  if (problem && refunded === 0) throw problem;
  return { settled: false, refunded };
}
