"use client";

import { useEffect, useState } from "react";
import { Field } from "./ui";

const two = (n: number) => String(n).padStart(2, "0");
const HOURS = Array.from({ length: 24 }, (_, hour) => two(hour));
const MINUTES = Array.from({ length: 12 }, (_, i) => two(i * 5));

/**
 * A date, an hour and a minute that hold one `datetime-local` value. That input itself won't do:
 * in Safari and Firefox its calendar has no clock, so people can't find where to set the time.
 */
export function When({ label, error, name, value, min, onChange }: {
  label: string;
  error?: string;
  name: string;
  value: string;
  /** The first day the calendar offers. */
  min?: string;
  onChange: (value: string) => void;
}) {
  const [date = "", time = ""] = value.split("T");
  const [hour = "", minute = ""] = time.split(":");
  const to = (d: string, h: string, m: string) => onChange(`${d}T${h || "00"}:${m || "00"}`);
  // "6 PM" where this browser's clock has 12 hours, or else "18". The server can't know, so it comes after the first render.
  const [hours, setHours] = useState(HOURS);
  useEffect(() => {
    const format = new Intl.DateTimeFormat(undefined, { hour: "numeric", timeZone: "UTC" });
    if (!format.resolvedOptions().hour12) return;
    void Promise.resolve().then(() => setHours(HOURS.map((_, h) => format.format(h * 3_600_000))));
  }, []);
  return (
    <Field row label={label} error={error}>
      {(control) => {
        const part = { "aria-invalid": control["aria-invalid"], "aria-describedby": control["aria-describedby"], className: control.className };
        return (
          <div className="flex flex-wrap gap-2">
            <div className="min-w-0 flex-1 basis-44">
              <input {...control} type="date" name={name} min={min} value={date} onChange={(event) => to(event.target.value, hour, minute)} />
            </div>
            <div className="flex min-w-0 flex-1 basis-60 items-center gap-2">
              <select {...part} aria-label={`${label}, hour`} value={hour} onChange={(event) => to(date, event.target.value, minute)}>
                {HOURS.map((h, i) => <option key={h} value={h}>{hours[i]}</option>)}
              </select>
              <span aria-hidden>:</span>
              <select {...part} aria-label={`${label}, minute`} value={minute} onChange={(event) => to(date, hour, event.target.value)}>
                {MINUTES.map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>
          </div>
        );
      }}
    </Field>
  );
}
