import { Minus, Plus } from "lucide-react";
import { Field } from "./ui";

const STEP =
  "grid place-items-center rounded-control transition-colors hover:bg-canvas " +
  "aria-disabled:cursor-not-allowed aria-disabled:text-soft/50 aria-disabled:hover:bg-transparent";

/** A number of spots between − and +. Editable, the number is a field anyone can type in. */
export function Stepper({
  label, hint, error, name, value, min, max, step, editable = false, onChange,
}: {
  label: string;
  hint?: string;
  error?: string;
  name?: string;
  value: number | string;
  min: number;
  max: number;
  step: number;
  editable?: boolean;
  onChange: (value: string) => void;
}) {
  const now = Number(value) || 0;
  const to = (next: number) => onChange(String(Math.min(max, Math.max(min, next))));
  const size = editable ? "size-12" : "size-14";
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => (
        <div className="flex items-center justify-between rounded-control bg-white ring-1 ring-edge has-aria-invalid:bg-alert-tint has-aria-invalid:ring-alert">
          <button type="button" aria-label="Fewer spots" className={`${STEP} ${size}`} aria-disabled={now <= min} onClick={() => to(now - step)}>
            <Minus aria-hidden className="size-5" />
          </button>
          {editable ? (
            <input
              name={name}
              inputMode="numeric"
              autoComplete="off"
              value={value}
              onChange={(event) => onChange(event.target.value)}
              {...control}
              className="h-12 min-w-0 flex-1 bg-transparent text-center text-lg font-semibold tabular-nums"
            />
          ) : (
            <output id={control.id} className="min-w-24 text-center text-lg font-semibold tabular-nums">{value} spots</output>
          )}
          <button type="button" aria-label="More spots" className={`${STEP} ${size}`} aria-disabled={now >= max} onClick={() => to(now + step)}>
            <Plus aria-hidden className="size-5" />
          </button>
        </div>
      )}
    </Field>
  );
}
