"use client";

import { Armchair, Banknote, CalendarDays, Clock, HandCoins, MapPin } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ComponentProps, type FormEvent, startTransition, useEffect, useRef, useState } from "react";
import type { Config, EventInput } from "@/bindings/showup/types";
import { saveDoorKey } from "@/lib/client/door-store";
import { showup } from "@/lib/client/showup";
import { createDoorKey, type DoorKey } from "@/lib/door";
import { type FormErrors, type FormValues, depositFrom, hoursLater, spotsFrom, validateEvent, zoneOrder } from "@/lib/event-form";
import { DOORS_OPEN_EARLY_SECS } from "@/lib/event-view";
import { formatDollars } from "@/lib/money";
import { eveningAhead, formatWhen, zoneLabel } from "@/lib/time";
import { useAccount } from "./Account";
import { AccountChoice } from "./AccountChoice";
import { useFollow } from "./focus";
import { NoPasskeys, usePasskeys } from "./NoPasskeys";
import { Room } from "./Room";
import { Stepper } from "./Stepper";
import { Button, CARD, CHOICE, CHOICE_BAR, Fact, Failure, Field, LocalTime, Notice } from "./ui";
import { useAction } from "./useAction";
import { When } from "./When";

const EMPTY: FormValues = {
  title: "", place: "", timezone: "", starts: "", ends: "", capacity: "30", deposit: "5", fund: "0",
};
const ORDER: (keyof FormValues)[] = [
  "title", "starts", "ends", "timezone", "place", "capacity", "deposit", "fund",
];
const PRESETS = ["1", "5", "10", "20"];

export function EventForm() {
  const router = useRouter();
  const { me, returning, signUp, signIn } = useAccount();
  const action = useAction();
  const [values, setValues] = useState(EMPTY);
  // The room changes when a field is left. On every keystroke it would flicker through all of them.
  const [shown, setShown] = useState({ title: "", capacity: 30 });
  const [errors, setErrors] = useState<FormErrors>({});
  const [config, setConfig] = useState<Config>();
  const [offline, setOffline] = useState(false);
  const [zones, setZones] = useState<[zone: string, label: string][]>([]);
  // What the review shows and "Create event" sends. None while the form is open.
  const [review, setReview] = useState<EventInput>();
  // From this moment on nobody could give a spot up again.
  const [late, setLate] = useState(false);
  const passkeys = usePasskeys();
  const stage = review ? "review" : "form";
  const toReview = useFollow("review", stage);
  const toForm = useFollow("new-event", stage);
  const form = useRef<HTMLFormElement>(null);
  // The page is kept when someone looks elsewhere, so each link may only set the spots and the deposit once.
  const linkUsed = useRef<string>(null);
  // One key per form, so a second try can tell whether the first one worked.
  const door = useRef<DoorKey>(null);

  useEffect(() => {
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
    showup("live").config().then(setConfig, () => {});
    // The zone list belongs to this browser, so it can't come from the server.
    void Promise.resolve().then(() => {
      const at = new Date();
      setZones(zoneOrder(here, Intl.supportedValuesOf("timeZone")).map((zone) => [zone, zoneLabel(zone, at)]));
      setValues((now) => {
        const timezone = now.timezone || here;
        const starts = now.starts || eveningAhead(Date.now(), timezone, 7);
        return { ...now, timezone, starts, ends: now.ends || hoursLater(starts) };
      });
      if (linkUsed.current === location.search) return;
      linkUsed.current = location.search;
      const asked = new URLSearchParams(location.search);
      const capacity = spotsFrom(asked.get("spots"));
      setValues((now) => ({ ...now, capacity, deposit: depositFrom(asked.get("deposit")) }));
      setShown((now) => ({ ...now, capacity: Number(capacity) }));
      // A review left open would still show, and create, the spots from before.
      setReview(undefined);
    });
  }, []);

  const set = (field: keyof FormValues) => (event: { target: { value: string } }) => {
    const { value } = event.target;
    setValues((now) => ({
      ...now,
      [field]: value,
      // Most events end a few hours after they start, so Ends follows until someone sets it.
      ...(field === "starts" && value && (!now.ends || (now.starts && now.ends === hoursLater(now.starts))) && {
        ends: hoursLater(value),
      }),
    }));
    setErrors((now) => ({ ...now, [field]: undefined, ...(field === "starts" && { ends: undefined }) }));
  };

  async function check() {
    const limits = config ?? (await showup("live").config().catch(() => undefined));
    setOffline(!limits);
    if (!limits) return false;
    setConfig(limits);
    const now = Date.now() / 1000;
    const checked = validateEvent(values, now, limits);
    if ("errors" in checked) {
      setErrors(checked.errors);
      const first = ORDER.find((field) => checked.errors[field]);
      form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return false;
    }
    // Enter in a field submits without leaving it, so the room may not have caught up.
    setShown({ title: checked.input.title, capacity: checked.input.capacity });
    setLate(Number(checked.input.starts_at - limits.cutoff_secs) <= now);
    setReview(checked.input);
    return true;
  }

  async function create(enter: () => Promise<string>) {
    if (!review) return;
    const api = showup("live");
    const key = (door.current ??= createDoorKey());
    let id: number | undefined;
    const created = await action.start(
      async () => {
        // Before anything is sent: an event must never exist without its key.
        saveDoorKey(key);
        const organizer = me ?? (await enter());
        id = (await api.create(organizer, review, key.publicKey)).eventId;
      },
      async () => (id = await api.findByDoorKey(key.publicKey)) !== undefined,
    );
    if (!created) return;
    // Next keeps this page. The next event needs its own key, and an empty form once this one is out of sight.
    door.current = null;
    startTransition(() => {
      router.push(`/e/live/${id}`);
      setValues(EMPTY);
      setShown({ title: "", capacity: Number(EMPTY.capacity) });
      setReview(undefined);
    });
  }

  const busy = action.busy || action.state === "done";
  const [enter, otherWay] = returning ? [signIn, signUp] : [signUp, signIn];
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void toReview(check);
  };
  const input = (field: keyof FormValues, props: ComponentProps<"input"> = {}) => {
    const InputFor = (control: ComponentProps<"input">) => (
      <input name={field} value={values[field]} onChange={set(field)} {...props} {...control} />
    );
    return InputFor;
  };

  const status = (
    <div role="status" className="empty:sr-only">
      {action.state === "working" && (
        <Notice>Follow your device’s prompt. Creating the event takes about 10 seconds.</Notice>
      )}
      {action.state === "confirming" && (
        <Notice>Confirming. The network is slow to answer, so we’re checking. You won’t get two events.</Notice>
      )}
      {action.state === "failed" && <Failure>{action.message}</Failure>}
      {offline && <Notice tone="problem">Can’t reach the network. Check your connection and try again.</Notice>}
    </div>
  );
  const funds = config?.funds ?? [];
  return (
    <main className="page grid flex-1 content-start gap-x-10 gap-y-7 pt-2 pb-16 md:grid-cols-[minmax(0,18.75rem)_minmax(0,1fr)] lg:grid-cols-[minmax(0,23.75rem)_minmax(0,1fr)] lg:pt-5 lg:pb-22">
      <aside className="flex flex-wrap items-center gap-5 self-start md:sticky md:top-6 md:block">
        <div className="@container w-32 shrink-0 rounded-card md:w-full">
          <Room {...shown} stateOf={(spot) => (spot === 1 ? "marked" : "free")} label={`A room with ${spots(shown.capacity)}`} />
        </div>
        <div className="min-w-0 flex-1 basis-32 md:mt-5">
          <p className="font-semibold">What guests will see</p>
          <p className="mt-0.5 text-sm text-soft">The room comes from the event’s name and the number of spots.</p>
        </div>
      </aside>
      <div className="flex min-w-0 flex-col gap-6">
        <h1 id="new-event" tabIndex={-1} className="sr-only">Create an event</h1>
        {!passkeys ? <NoPasskeys what="create an event" /> : review ? (
          <section id="review" tabIndex={-1} aria-labelledby="review-title" className="flex flex-col gap-6">
            <div className="flex items-start justify-between gap-4">
              <h2 id="review-title" className="min-w-0 text-page [overflow-wrap:anywhere]">{review.title}</h2>
              <Button
                look="soft"
                size="medium"
                className="shrink-0"
                disabled={busy}
                onClick={() => void toForm(async () => {
                  setReview(undefined);
                  return true;
                })}
              >
                Edit
              </Button>
            </div>
            <ul className={`${CARD} flex flex-col gap-3`}>
              <Fact icon={CalendarDays}>
                <p className="font-semibold">
                  {formatWhen(Number(review.starts_at), review.timezone, undefined, Number(review.ends_at))}
                </p>
                <LocalTime from={Number(review.starts_at)} until={Number(review.ends_at)} timezone={review.timezone} />
              </Fact>
              <Fact icon={MapPin}>{review.place}</Fact>
              {config && (
                <Fact icon={Clock}>
                  <p>Guests can save a spot until it starts, {formatWhen(Number(review.starts_at), review.timezone)}.</p>
                  {!late && <p>They can give it up until {formatWhen(Number(review.starts_at - config.cutoff_secs), review.timezone)}.</p>}
                  <p>
                    Check-in is open {formatWhen(
                      Number(review.starts_at) - DOORS_OPEN_EARLY_SECS, review.timezone, undefined,
                      Number(review.ends_at + config.grace_secs),
                    )}.
                  </p>
                </Fact>
              )}
              <Fact icon={Armchair}>{spots(review.capacity)}</Fact>
              <Fact icon={Banknote}>{formatDollars(review.deposit)} deposit</Fact>
              <Fact icon={HandCoins}>
                If someone doesn’t come, their deposit goes to {funds[review.fund]?.name ?? "the event’s fund"}.
              </Fact>
            </ul>
            {late && <Notice tone="warning">This starts in less than a day, so guests can’t give up a spot once they’ve saved it.</Notice>}
            {status}
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <Button busy={busy} disabled={me === undefined} onClick={() => void create(enter)}>
                  {busy ? "Creating your event" : "Create event"}
                </Button>
                <p className="text-soft">Nothing can be changed after this.</p>
              </div>
              <p className="text-sm text-soft">
                {me !== undefined && (me
                  ? "Your device asks once, to create the event. "
                  : `Your device asks twice: once to ${returning ? "sign in" : "create your account"}, then to create the event. `)}
                It costs you nothing, and you need no USDC.
              </p>
              {me === null && !action.busy && (
                <AccountChoice returning={returning} busy={action.busy} onOther={() => void create(otherWay)} />
              )}
            </div>
          </section>
        ) : (
          <form
            ref={form}
            noValidate
            onSubmit={submit}
            onBlur={() => setShown({ title: values.title.trim(), capacity: Number(spotsFrom(values.capacity)) })}
            className="flex flex-col gap-6"
          >
            <div className="flex flex-col gap-2">
              <Field label="Event name" hideLabel error={errors.title}>
                {({ className, ...control }) =>
                  input("title", { autoComplete: "off", placeholder: "Event name" })({
                    ...control,
                    className: `${className} min-h-18 text-page font-bold tracking-tight placeholder:text-soft`,
                  })
                }
              </Field>
              <p className="text-sm text-soft">The name and place are public. Nothing can be changed once the event exists, so check the times too.</p>
            </div>
            <div className={`${CARD} @container flex flex-col gap-4`}>
              <When label="Starts" name="starts" value={values.starts} error={errors.starts} onChange={(value) => set("starts")({ target: { value } })} />
              <When label="Ends" name="ends" value={values.ends} min={values.starts.split("T")[0]} error={errors.ends} onChange={(value) => set("ends")({ target: { value } })} />
              <Field row label="Time zone of the event" error={errors.timezone}>
                {(control) => (
                  <select name="timezone" value={values.timezone} onChange={set("timezone")} {...control}>
                    {zones.map(([zone, label]) => <option key={zone} value={zone}>{label}</option>)}
                  </select>
                )}
              </Field>
              <Field row label="Place" hint="An address, or the full https:// link if it’s online" error={errors.place}>
                {input("place", { autoComplete: "off" })}
              </Field>
            </div>
            <div className={`${CARD} @container flex flex-col gap-4`}>
              <Stepper
                row
                label="Spots"
                hint="Up to 200"
                error={errors.capacity}
                name="capacity"
                value={values.capacity}
                min={1}
                max={200}
                step={1}
                onChange={(value) => set("capacity")({ target: { value } })}
              />
              <Field row label="Deposit in dollars" hint="$1 to $20 in test money" error={errors.deposit}>
                {({ className, ...control }) => (
                  <>
                    <div className="relative">
                      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3.5 grid place-items-center text-soft">$</span>
                      {input("deposit", { inputMode: "decimal" })({ ...control, className: `${className} pl-7` })}
                    </div>
                    <div role="group" aria-label="Common deposits" className={CHOICE_BAR}>
                      {PRESETS.map((dollars) => (
                        <button
                          key={dollars}
                          type="button"
                          className={CHOICE}
                          aria-pressed={Number(values.deposit) === Number(dollars)}
                          onClick={() => set("deposit")({ target: { value: dollars } })}
                        >
                          ${dollars}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </Field>
              {funds.length > 1 && (
                <Field row label="If someone doesn’t come, their deposit goes to" error={errors.fund}>
                  {(control) => (
                    <select name="fund" value={values.fund} onChange={set("fund")} {...control}>
                      {funds.map((fund, i) => <option key={fund.address} value={i}>{fund.name}</option>)}
                    </select>
                  )}
                </Field>
              )}
            </div>
            {funds.length > 0 && (
              <div>
                {funds.length === 1 && <p>If someone doesn’t come, their deposit goes to {funds[0].name}.</p>}
                <p className="mt-1.5 text-sm text-soft">You can’t receive deposits yourself, so nobody has to wonder.</p>
              </div>
            )}
            {status}
            <Button type="submit" className="w-full">Review event</Button>
          </form>
        )}
      </div>
    </main>
  );
}

const spots = (n: number) => (n === 1 ? "1 spot" : `${n} spots`);
