"use client";

import { ArrowDown, Check, ScanLine, X } from "lucide-react";
import { useState } from "react";
import { addPretendGuests, pretendGuests } from "@/lib/client/pretend-guests";
import type { Guest } from "@/lib/client/showup";
import { demoSteps, type DemoStep, formatLeft } from "@/lib/demo";
import { cutoffAt, type describe, graceEnds } from "@/lib/event-view";
import { CloseEvent } from "./CloseEvent";
import { Button, ButtonLink, CARD, TEXT_ACTION } from "./ui";
import type { EventData } from "./useEvent";

/** Walks one person through both sides of an event that lasts minutes. */
export function DemoGuide({
  id, data, view, now, refresh,
}: {
  id: number;
  data: EventData;
  view: ReturnType<typeof describe>;
  now: number;
  refresh: () => void;
}) {
  const { event, config, mine, guests } = data;
  const steps = demoSteps({
    now,
    startsAt: Number(event.input.starts_at),
    cutoffAt: cutoffAt(event, config),
    closesAt: graceEnds(event, config) + 7,
    pretend: countPretend(id, guests),
    mine: mine?.status.tag,
    arrived: event.checked_in,
    finished: view.phase === "settled" || view.phase === "cancelled",
  });
  const [all, setAll] = useState(false);
  const finished = steps.every((step) => step.state === "done" || step.state === "missed");

  return (
    <section aria-label="Demo guide" className={`${CARD} mb-8 grid gap-x-12 gap-y-5 lg:mb-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:p-8`}>
      <div>
      <h2 className="text-section">{finished ? "That’s the whole life of an event" : "Run this event yourself"}</h2>
      <p className="mt-3 max-w-prose text-soft">
        {finished
          ? "A real event works the same way, with a day instead of seconds for each deadline."
          : "It starts 3 minutes after you made it and lasts 30 seconds. Real events give people a day where this one gives them seconds."}
      </p>
      {finished && (
        <div className="mt-5 flex flex-wrap gap-3">
          <ButtonLink size="medium" href="/new">Create a real event</ButtonLink>
          <ButtonLink size="medium" href="/demo" look="soft">Run the demo again</ButtonLink>
        </div>
      )}
      </div>
      <div>
      <ol className="flex flex-col gap-1">
        {steps.map((step, i) => (
          <li
            key={step.id}
            aria-current={step.state === "now" ? "step" : undefined}
            className={`flex gap-4 rounded-control px-3 ${step.state === "now" ? "bg-canvas py-4 ring-1 ring-line" : `py-1.5 ${all || finished ? "" : "max-md:hidden"}`}`}
          >
            <span
              className={`grid size-9 shrink-0 place-items-center rounded-full font-semibold ${
                step.state === "done" ? "bg-ink/9 text-ink" : step.state === "now" ? "bg-ink text-white" : "bg-line text-soft"
              }`}
            >
              {step.state === "done" ? (
                <Check aria-hidden className="size-5" />
              ) : step.state === "missed" ? (
                <X aria-hidden className="size-5" />
              ) : (
                i + 1
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-4">
                <strong className="font-semibold">{TITLES[step.id]}</strong>
                <span className="text-sm text-soft tabular-nums">{clock(step, now)}</span>
              </div>
              {step.state === "now" && <Now {...{ step, id, data, view, now, refresh }} />}
            </div>
          </li>
        ))}
      </ol>
      {/* On a phone only the step to do now shows, so the event itself isn't a screen away. */}
      {!finished && (
        <button type="button" className={`${TEXT_ACTION} mt-1 md:hidden`} aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "Show only this step" : `Show all ${steps.length} steps`}
        </button>
      )}
      </div>
    </section>
  );
}

const TITLES: Record<DemoStep["id"], string> = {
  guests: "Add two pretend guests",
  save: "Save a spot for yourself",
  "give-up": "Give it up and get your $5 back",
  "check-in": "Check in one guest, and leave one out",
  close: "Close the event",
};

function clock({ state, until, from }: DemoStep, now: number): string {
  if (state === "done") return "Done";
  if (state === "missed") return "Time’s up";
  if (from !== undefined) return now < from ? `Opens in ${formatLeft(from - now)}` : "Open now";
  return until === undefined ? "" : `${formatLeft(until - now)} left`;
}

function Now({ step, ...event }: { step: DemoStep } & Parameters<typeof DemoGuide>[0]) {
  const { id, data, view, refresh } = event;
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  async function add() {
    setState("busy");
    const next = await addPretendGuests(id, data.event.input.deposit).then(() => "idle" as const, () => "failed" as const);
    setState(next);
    refresh();
  }
  switch (step.id) {
    case "guests":
      return (
        <>
          <p>They’re simulated: two throwaway accounts that put down real test deposits.</p>
          <Button size="medium" className="mt-3" onClick={add} busy={state === "busy"}>
            {state === "busy" ? "Adding them, about 20 seconds" : "Add two pretend guests"}
          </Button>
          <p role="status" className="text-sm font-semibold text-alert">{state === "failed" ? "That didn’t work. Try again." : ""}</p>
        </>
      );
    case "save":
      return (
        <>
          <p>You’re the organizer and a guest at once, so use the same button your guests would.</p>
          <Go href="#your-spot">Go to “Save my spot”</Go>
        </>
      );
    case "give-up":
      return (
        <>
          <p>Or keep it, if you’d like to be the one who shows up.</p>
          <Go href="#your-spot">Go to your ticket</Go>
        </>
      );
    case "check-in":
      return (
        <>
          <p>Open check-in, pick a guest from the list, and watch their $5 go back. Leave the other one out.</p>
          <ButtonLink className="mt-3" size="medium" icon={ScanLine} href={`/door/fast/${id}`}>Open check-in</ButtonLink>
        </>
      );
    case "close":
      return view.phase === "needs-settling" || view.phase === "needs-refunds"
        ? <CloseEvent instance="fast" {...event} inGuide />
        : <p>You can close it here once check-in has ended.</p>;
  }
}

function Go({ href, children }: { href: string; children: string }) {
  return <ButtonLink className="mt-3" size="medium" look="soft" icon={ArrowDown} href={href}>{children}</ButtonLink>;
}

function countPretend(id: number, guests: Guest[]): number {
  const pretend = new Set(pretendGuests(id));
  return guests.filter((guest) => pretend.has(guest.address)).length;
}
