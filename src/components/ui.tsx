import { ChevronDown, CircleAlert, CircleCheck, Info, LoaderCircle, type LucideIcon, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { type ComponentProps, type ReactNode, useId } from "react";
import { NO_PROMPT } from "@/lib/errors";
import { formatHere, formatWhen } from "@/lib/time";

const LOOKS = {
  main: "bg-ink text-white hover:bg-ink-raised",
  soft: "bg-ink/9 text-ink hover:bg-ink/14",
  danger: "text-alert hover:bg-alert-tint",
};
const SIZES = {
  large: "min-h-13 px-6 py-3",
  medium: "min-h-11 px-4 py-2",
};
const SHAPE =
  "inline-flex items-center justify-center gap-2 rounded-control text-center font-semibold " +
  "transition-[background-color,scale] duration-150 active:scale-98 " +
  "disabled:cursor-not-allowed disabled:bg-line disabled:text-soft disabled:active:scale-100 " +
  "aria-disabled:cursor-not-allowed aria-disabled:bg-line aria-disabled:text-soft aria-disabled:active:scale-100";

interface Look {
  look?: keyof typeof LOOKS;
  size?: keyof typeof SIZES;
  icon?: LucideIcon;
}
const buttonClass = ({ look = "main", size = "large" }: Look, extra = "") =>
  `${SHAPE} ${SIZES[size]} ${LOOKS[look]} ${extra}`;

export function Button({
  look, size, icon: Icon, busy = false, className, children, onClick, ...props
}: ComponentProps<"button"> & Look & {
  /** Working on it: does nothing and shows so, but keeps the keyboard. A form still has to refuse a second submit. */
  busy?: boolean;
}) {
  return (
    <button
      type="button"
      className={buttonClass({ look, size }, className)}
      aria-disabled={busy || undefined}
      onClick={busy ? undefined : onClick}
      {...props}
    >
      {busy ? <LoaderCircle aria-hidden className="size-5 shrink-0 animate-spin" /> : Icon && <Icon aria-hidden className="size-5 shrink-0" />}
      {children}
    </button>
  );
}

export function ButtonLink({ look, size, icon: Icon, className, children, ...props }: ComponentProps<typeof Link> & Look) {
  return (
    <Link className={buttonClass({ look, size }, className)} {...props}>
      {Icon && <Icon aria-hidden className="size-5 shrink-0" />}
      {children}
    </Link>
  );
}

/** A link or small action beside text, still 44 px tall to touch. */
export const TEXT_ACTION =
  "inline-flex min-h-11 items-center gap-1.5 font-semibold text-ink underline-offset-4 hover:underline";

/** Two or more ways to go, side by side. The chosen `CHOICE` has `aria-pressed="true"`. */
export const CHOICE_BAR = "flex flex-wrap gap-1 rounded-control bg-ink/9 p-1";
export const CHOICE =
  "inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-3 font-semibold ring-inset " +
  "transition-[background-color,box-shadow,scale] duration-300 ease-out active:scale-98 " +
  "hover:bg-ink/6 aria-pressed:bg-white aria-pressed:ring-2 aria-pressed:ring-ink";

/** A row that opens in place. */
export function Fold({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="fold [&[open]>summary>svg]:rotate-180" open={open}>
      <summary className="flex min-h-11 items-center justify-between gap-3 font-semibold">
        {title}
        <ChevronDown aria-hidden className="size-5 shrink-0 transition-transform duration-300 ease-out" />
      </summary>
      <div className="pb-3">{children}</div>
    </details>
  );
}

/** White on the canvas. Never put one inside another. */
export const CARD = "rounded-card bg-white p-5 ring-1 ring-line sm:p-6";

export function Field({
  label,
  hint,
  error,
  row = false,
  hideLabel = false,
  children,
}: {
  label: string;
  /** The label beside the control, once the card around it (an `@container`) is wide enough. */
  row?: boolean;
  /** Only for a control whose own text says what it is. */
  hideLabel?: boolean;
  hint?: ReactNode;
  error?: string;
  /** Renders the control with the props that tie it to its label and messages. */
  children: (control: {
    id: string;
    className: string;
    "aria-invalid": boolean;
    "aria-describedby": string | undefined;
  }) => ReactNode;
}) {
  const id = useId();
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${row ? "@md:grid @md:grid-cols-[10rem_minmax(0,1fr)] @md:gap-x-5" : ""}`}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : `font-semibold ${row ? "@md:pt-3.5" : ""}`}>
        {label}
      </label>
      <div className="flex min-w-0 flex-col gap-1.5">
        {children({
          id,
          className:
            "min-h-13 w-full min-w-0 rounded-control border border-transparent bg-ink/6 px-3.5 transition-colors " +
            "hover:bg-ink/9 focus:bg-white aria-invalid:border-alert aria-invalid:bg-alert-tint",
          "aria-invalid": Boolean(error),
          "aria-describedby": described || undefined,
        })}
        {hint && (
          <p id={`${id}-hint`} className="text-sm text-soft empty:hidden">
            {hint}
          </p>
        )}
        {error && (
          <p id={`${id}-error`} className="flex items-start gap-1.5 text-sm font-semibold text-alert">
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

const TONES = {
  info: { box: "bg-canvas ring-line", mark: "text-ink", Icon: Info },
  good: { box: "bg-canvas ring-line", mark: "text-ink", Icon: CircleCheck },
  warning: { box: "bg-warn-tint ring-warn/20", mark: "text-warn", Icon: TriangleAlert },
  problem: { box: "bg-alert-tint ring-alert/20", mark: "text-alert", Icon: CircleAlert },
};
type Tone = keyof typeof TONES;

export function Notice({ tone = "info", children }: { tone?: Tone; children: ReactNode }) {
  const { box, mark, Icon } = TONES[tone];
  return (
    <div className={`flex gap-3 rounded-control px-4 py-3 text-ink ring-1 ring-inset ${box}`}>
      <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${mark}`} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Why something didn't happen. A closed passkey prompt is a change of mind, not an error. */
export function Failure({ children }: { children: string }) {
  return <Notice tone={children === NO_PROMPT ? "info" : "problem"}>{children}</Notice>;
}

/** One or two words about a state. */
export function Chip({ tone = "info", children }: { tone?: Tone; children: ReactNode }) {
  const { box, mark } = TONES[tone];
  return (
    <span className={`inline-flex min-h-7 items-center rounded-full px-3 text-sm font-semibold ring-1 ring-inset ${box} ${mark}`}>
      {children}
    </span>
  );
}

/** A line of facts led by an icon, inside a `<ul>`. */
export function Fact({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-soft" />
      <div className="min-w-0 [overflow-wrap:anywhere]">{children}</div>
    </li>
  );
}

/** The same moment on this person's own clock, if that differs. */
export function LocalTime({ from, until, timezone }: { from: number; until: number; timezone: string }) {
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const clock = (zone: string) => formatWhen(from, zone, "en").replace(/ [^ ]+$/, "");
  if (clock(here) === clock(timezone)) return null;
  return <p className="text-sm font-normal text-soft">{formatHere(from, until, here, timezone)} where you are</p>;
}
