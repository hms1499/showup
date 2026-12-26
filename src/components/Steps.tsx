import { Check, X } from "lucide-react";
import { Fragment } from "react";
import { ORGANIZER_STEPS } from "@/lib/organizer-steps";

export type StepState = "done" | "now" | "later" | "missed";

/** The round mark of a step. Words beside it say the same. */
export function StepMark({ state, number }: { state: StepState; number: number }) {
  const look = { done: "bg-ink/9 text-ink", now: "bg-ink text-white", later: "text-soft ring-2 ring-line ring-inset", missed: "bg-line text-soft" };
  const Icon = state === "done" ? Check : state === "missed" ? X : undefined;
  return (
    <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${look[state]}`}>
      {Icon ? <Icon aria-hidden className="size-5" /> : number}
    </span>
  );
}

/** Where an organizer's event is. `step` counts from 0, and past the last one everything is done. */
export function Track({ step }: { step: number }) {
  return (
    <ol aria-label="Your event, step by step" className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-sm font-semibold">
      {ORGANIZER_STEPS.map((name, i) => (
        <Fragment key={name}>
          {i > 0 && <li aria-hidden className={`h-0.5 min-w-1.5 flex-1 rounded-full ${i <= step ? "bg-ink" : "bg-line"}`} />}
          <li aria-current={i === step ? "step" : undefined} className={`flex items-center gap-2 ${i === step ? "" : "text-soft"}`}>
            <StepMark state={i < step ? "done" : i === step ? "now" : "later"} number={i + 1} />
            <span>{name}{i < step && <span className="sr-only">, done</span>}</span>
          </li>
        </Fragment>
      ))}
    </ol>
  );
}

/** What to do, and what comes after it with its time. */
export function NowNext({ now, next }: { now: string; next: string }) {
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2.5 rounded-control bg-canvas p-4 ring-1 ring-line ring-inset">
      <dt className="font-semibold">Now</dt>
      <dd>{now}</dd>
      <dt className="font-semibold">Next</dt>
      <dd className="text-soft">{next}</dd>
    </dl>
  );
}
