"use client";

import { useRouter } from "next/navigation";
import { type ComponentProps, type FormEvent, startTransition, useEffect, useRef, useState } from "react";
import type { Config } from "@/bindings/showup/types";
import { saveDoorKey } from "@/lib/client/door-store";
import { showup } from "@/lib/client/showup";
import { createDoorKey, type DoorKey } from "@/lib/door";
import { type FormErrors, type FormValues, spotsFrom, validateEvent } from "@/lib/event-form";
import { planRoom } from "@/lib/room";
import { useAccount } from "./Account";
import { AccountChoice } from "./AccountChoice";
import { Room } from "./Room";
import { Button, Field, Notice } from "./ui";
import { useAction } from "./useAction";

const EMPTY: FormValues = {
  title: "", place: "", timezone: "", starts: "", ends: "", capacity: "30", deposit: "5", fund: "0",
};
const ORDER: (keyof FormValues)[] = [
  "title", "starts", "ends", "timezone", "place", "capacity", "deposit", "fund",
];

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
  const [zones, setZones] = useState<string[]>([]);
  const form = useRef<HTMLFormElement>(null);
  // The page is kept when someone looks elsewhere, so each link may only set the spots once.
  const linkUsed = useRef<string>(null);
  // One key per form, so a second try can tell whether the first one worked.
  const door = useRef<DoorKey>(null);

  useEffect(() => {
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
    showup("live").config().then(setConfig, () => {});
    // The zone list belongs to this browser, so it can't come from the server.
    void Promise.resolve().then(() => {
      setZones([...new Set([here, "UTC", ...Intl.supportedValuesOf("timeZone")])]);
      setValues((now) => ({ ...now, timezone: now.timezone || here }));
      if (linkUsed.current === location.search) return;
      linkUsed.current = location.search;
      const capacity = spotsFrom(new URLSearchParams(location.search).get("spots"));
      setValues((now) => ({ ...now, capacity }));
      setShown((now) => ({ ...now, capacity: Number(capacity) }));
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
    if (!created) return;
    // Next keeps this page. The next event needs its own key, and an empty form once this one is out of sight.
    door.current = null;
    startTransition(() => {
      router.push(`/e/live/${id}`);
      setValues(EMPTY);
      setShown({ title: "", capacity: Number(EMPTY.capacity) });
    });
  }

  const busy = action.busy || action.state === "done";
  const [enter, otherWay] = returning ? [signIn, signUp] : [signUp, signIn];
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!busy) void create(enter);
  };
  const input = (field: keyof FormValues, props: ComponentProps<"input"> = {}) => {
    const InputFor = (control: ComponentProps<"input">) => (
      <input name={field} value={values[field]} onChange={set(field)} {...props} {...control} />
    );
    return InputFor;
  };

  const color = shown.title ? planRoom(shown.title, shown.capacity).color : "sky";
  return (
    <main data-page-room={color} className="page grid flex-1 content-start gap-x-10 gap-y-7 pt-2 pb-16 md:grid-cols-[minmax(0,18.75rem)_minmax(0,1fr)] lg:grid-cols-[minmax(0,23.75rem)_minmax(0,1fr)] lg:pt-5 lg:pb-22">
      <aside className="flex flex-wrap items-center gap-5 self-start md:sticky md:top-6 md:block">
        <div className="@container w-32 shrink-0 rounded-card shadow-room md:w-full">
          <Room {...shown} color={color} stateOf={(spot) => (spot === 1 ? "marked" : "free")} label={`A room with ${shown.capacity} spots`} />
        </div>
        <div className="min-w-0 flex-1 basis-32 md:mt-5">
          <p className="font-semibold">What guests will see</p>
          <p className="mt-0.5 text-sm text-soft">The room comes from the event’s name and the number of spots.</p>
        </div>
      </aside>
      <form
        ref={form}
        noValidate
        onSubmit={submit}
        onBlur={() => setShown({ title: values.title.trim(), capacity: Number(spotsFrom(values.capacity)) })}
        className="flex min-w-0 flex-col gap-6"
      >
        <div>
          <h1 className="text-xl">Create an event</h1>
          <p className="mt-1.5 text-soft">The name and place are public. Nothing can be changed once the event exists, so check the times too.</p>
        </div>
        <Field label="Event name" error={errors.title}>
          {({ className, ...control }) =>
            input("title", { autoComplete: "off" })({ ...control, className: `${className} min-h-18 text-2xl font-bold tracking-tight lg:text-3xl` })
          }
        </Field>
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
        <Field label="Place" hint="An address, or the full https:// link if it’s online" error={errors.place}>
          {input("place", { autoComplete: "off" })}
        </Field>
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
        <div role="status" className="empty:sr-only">
          {action.state === "working" && (
            <Notice>Follow your device’s prompt. Creating the event takes about 10 seconds.</Notice>
          )}
          {action.state === "confirming" && (
            <Notice>Confirming. The network is slow to answer, so we’re checking. You won’t get two events.</Notice>
          )}
          {action.state === "failed" && <Notice tone="problem">{action.message}</Notice>}
          {offline && <Notice tone="problem">Can’t reach the network. Check your connection and try again.</Notice>}
        </div>
        <div className="flex flex-col gap-2">
          <Button type="submit" busy={busy} disabled={me === undefined}>
            {busy ? "Creating your event" : "Create event"}
          </Button>
          {me === null && !action.busy && (
            <AccountChoice returning={returning} busy={action.busy} onOther={() => void create(otherWay)} />
          )}
        </div>
      </form>
    </main>
  );
}

function laterThatDay(starts: string): string {
  const [day, time] = starts.split("T");
  const hour = Number(time.slice(0, 2)) + 3;
  return hour > 23 ? `${day}T23:59` : `${day}T${String(hour).padStart(2, "0")}${time.slice(2)}`;
}
