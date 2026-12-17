"use client";

import { useRouter } from "next/navigation";
import { type ComponentProps, type FormEvent, useEffect, useRef, useState } from "react";
import type { Config } from "@/bindings/showup/types";
import { saveDoorKey } from "@/lib/client/door-store";
import { showup } from "@/lib/client/showup";
import { createDoorKey, type DoorKey } from "@/lib/door";
import { type FormErrors, type FormValues, validateEvent } from "@/lib/event-form";
import { formatDollars, parseDollars } from "@/lib/money";
import { formatWhen, zonedToUnix } from "@/lib/time";
import { useAccount } from "./Account";
import { SeatMap } from "./SeatMap";
import { Button, Field, Notice, TEXT_ACTION } from "./ui";
import { useAction } from "./useAction";

const EMPTY: FormValues = {
  title: "", place: "", timezone: "", starts: "", ends: "", capacity: "30", deposit: "5", fund: "0",
};
const ORDER: (keyof FormValues)[] = [
  "title", "starts", "ends", "timezone", "place", "capacity", "deposit", "fund",
];

export function EventForm() {
  const router = useRouter();
  const { me, signUp, signIn } = useAccount();
  const action = useAction();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<FormErrors>({});
  const [config, setConfig] = useState<Config>();
  const [offline, setOffline] = useState(false);
  const [zones, setZones] = useState<string[]>([]);
  const form = useRef<HTMLFormElement>(null);
  // One key per form, so a second try can tell whether the first one worked.
  const door = useRef<DoorKey>(null);

  useEffect(() => {
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
    showup("live").config().then(setConfig, () => {});
    // The zone list belongs to this browser, so it can't come from the server.
    void Promise.resolve().then(() => {
      setZones([...new Set([here, "UTC", ...Intl.supportedValuesOf("timeZone")])]);
      setValues((now) => ({ ...now, timezone: now.timezone || here }));
    });
  }, []);

  const set = (field: keyof FormValues) => (event: { target: { value: string } }) => {
    const { value } = event.target;
    setValues((now) => ({
      ...now,
      [field]: value,
      // Most events end a few hours after they start, on the same day.
      ...(field === "starts" && !now.ends && value && { ends: laterThatDay(value) }),
    }));
    setErrors((now) => ({ ...now, [field]: undefined, ...(field === "starts" && { ends: undefined }) }));
  };

  async function create(enter: () => Promise<string>) {
    const api = showup("live");
    const limits = config ?? (await api.config().catch(() => undefined));
    setOffline(!limits);
    if (!limits) return;
    setConfig(limits);
    const checked = validateEvent(values, Date.now() / 1000, limits);
    if ("errors" in checked) {
      setErrors(checked.errors);
      const first = ORDER.find((field) => checked.errors[field]);
      form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    const key = (door.current ??= createDoorKey());
    let id: number | undefined;
    const created = await action.start(
      async () => {
        // Before anything is sent: an event must never exist without its key.
        saveDoorKey(key);
        const organizer = me ?? (await enter());
        id = (await api.create(organizer, checked.input, key.publicKey)).eventId;
      },
      async () => (id = await api.findByDoorKey(key.publicKey)) !== undefined,
    );
    if (created) router.push(`/e/live/${id}`);
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void create(signUp);
  };
  const input = (field: keyof FormValues, props: ComponentProps<"input"> = {}) => {
    const InputFor = (control: ComponentProps<"input">) => (
      <input name={field} value={values[field]} onChange={set(field)} {...props} {...control} />
    );
    return InputFor;
  };

  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-x-16 gap-y-8 px-5 pt-4 pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:pt-8">
      <form ref={form} noValidate onSubmit={submit} className="flex flex-col gap-6">
        <h1 className="text-2xl">Create an event</h1>
        <p>The name and place are public, and can’t be changed later.</p>
        <Field label="Event name" error={errors.title}>{input("title", { autoComplete: "off" })}</Field>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Starts" error={errors.starts}>{input("starts", { type: "datetime-local" })}</Field>
          <Field label="Ends" error={errors.ends}>{input("ends", { type: "datetime-local" })}</Field>
        </div>
        <Field label="Time zone of the event" error={errors.timezone}>
          {(control) => (
            <select name="timezone" value={values.timezone} onChange={set("timezone")} {...control}>
              {zones.map((zone) => <option key={zone}>{zone}</option>)}
            </select>
          )}
        </Field>
        <Field label="Place" error={errors.place}>{input("place", { autoComplete: "off" })}</Field>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Spots" hint="Up to 200" error={errors.capacity}>{input("capacity", { inputMode: "numeric" })}</Field>
          <Field label="Deposit in dollars" hint="$1 to $20 in test money" error={errors.deposit}>
            {input("deposit", { inputMode: "decimal" })}
          </Field>
        </div>
        <Field
          label="If someone doesn’t come, their deposit goes to"
          hint="You can’t receive deposits yourself, so nobody has to wonder."
          error={errors.fund}
        >
          {(control) => (
            <select name="fund" value={values.fund} onChange={set("fund")} {...control}>
              {config?.funds.map((fund, i) => <option key={fund.address} value={i}>{fund.name}</option>)}
            </select>
          )}
        </Field>
        <div role="status" className="empty:hidden">
          {action.state === "working" && (
            <Notice>Follow your device’s prompt. Creating the event takes about 10 seconds.</Notice>
          )}
          {action.state === "confirming" && (
            <Notice>Confirming. The network is slow to answer, so we’re checking. You won’t get two events.</Notice>
          )}
          {action.state === "failed" && <Notice tone="problem">{action.message}</Notice>}
          {offline && <Notice tone="problem">Can’t reach the network. Check your connection and try again.</Notice>}
        </div>
        <Button type="submit" disabled={action.busy || action.state === "done" || me === undefined}>
          {action.busy || action.state === "done" ? "Creating your event" : "Create event"}
        </Button>
        {me === null && !action.busy && (
          <button type="button" className={`${TEXT_ACTION} self-start text-sm`} onClick={() => void create(signIn)}>
            I’ve used ShowUp before
          </button>
        )}
      </form>
      <Preview values={values} />
    </main>
  );
}

function laterThatDay(starts: string): string {
  const [day, time] = starts.split("T");
  const hour = Number(time.slice(0, 2)) + 3;
  return hour > 23 ? `${day}T23:59` : `${day}T${String(hour).padStart(2, "0")}${time.slice(2)}`;
}

/** The event page as guests will see it. Only where there is room beside the form. */
function Preview({ values }: { values: FormValues }) {
  const starts = values.timezone ? zonedToUnix(values.starts, values.timezone) : NaN;
  const deposit = parseDollars(values.deposit);
  const spots = Math.min(Math.max(Math.trunc(Number(values.capacity)) || 1, 1), 200);
  return (
    <aside aria-label="Preview" className="hidden self-start rounded-panel bg-pale p-8 lg:sticky lg:top-6 lg:block">
      <p className="text-sm">What guests will see</p>
      <p className="mt-4 text-2xl font-extrabold tracking-tight [overflow-wrap:anywhere]">{values.title.trim() || "Your event"}</p>
      <p className="mt-3 text-lg [overflow-wrap:anywhere]">
        {Number.isNaN(starts) ? "Date and time" : formatWhen(starts, values.timezone)}
        <br />
        {values.place.trim() || "Place"}
      </p>
      <div className="my-6 [--color-pale:#fff]">
        <SeatMap capacity={spots} stateOf={(spot) => (spot === 1 ? "marked" : "free")} label={`${spots} spots`} />
      </div>
      <p>Put down {deposit ? formatDollars(deposit) : "a deposit"} to save your spot. Show up and get it back.</p>
    </aside>
  );
}
