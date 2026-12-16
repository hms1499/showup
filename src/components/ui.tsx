import Link from "next/link";
import { type ComponentProps, type ReactNode, useId } from "react";

const LOOKS = {
  main: "bg-mine text-ink hover:bg-[#ffc547]",
  dark: "bg-ink text-white hover:bg-[#2a3170]",
  quiet: "bg-quiet text-ink hover:bg-[#d8def6]",
};
const SHAPE =
  "inline-flex items-center justify-center rounded-control text-center font-semibold " +
  "transition-colors disabled:cursor-not-allowed disabled:bg-quiet disabled:text-ink/75";

const LARGE = "min-h-14 px-6 py-3 text-lg";
const SMALL = "min-h-11 px-4 py-2";

type Look = { look?: keyof typeof LOOKS };

export function Button({
  look = "main", small = false, className = "", ...props
}: ComponentProps<"button"> & Look & { small?: boolean }) {
  return <button type="button" className={`${SHAPE} ${small ? SMALL : LARGE} ${LOOKS[look]} ${className}`} {...props} />;
}

export function ButtonLink({ look = "main", className = "", ...props }: ComponentProps<typeof Link> & Look) {
  return <Link className={`${SHAPE} ${LARGE} ${LOOKS[look]} ${className}`} {...props} />;
}

/** A small action inside text or a header, still 44 px tall to touch. */
export const TEXT_ACTION =
  "inline-flex min-h-11 items-center underline underline-offset-4 hover:decoration-2";

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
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
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {children({
        id,
        className:
          "min-h-14 w-full min-w-0 rounded-[14px_14px_6px_6px] border-2 border-ink bg-white px-4 text-lg " +
          "aria-invalid:border-alert",
        "aria-invalid": Boolean(error),
        "aria-describedby": described || undefined,
      })}
      {hint && (
        <p id={`${id}-hint`} className="text-sm">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm font-semibold text-alert">
          {error}
        </p>
      )}
    </div>
  );
}

const TONES = {
  info: "bg-quiet text-ink",
  good: "bg-here text-white",
  // Not filled: a filled amber box is a button.
  warning: "bg-white text-ink ring-3 ring-inset ring-mine",
  problem: "bg-white text-ink ring-3 ring-inset ring-alert",
};

export function Notice({ tone = "info", children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return <div className={`rounded-control px-5 py-4 ${TONES[tone]}`}>{children}</div>;
}
