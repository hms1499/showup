"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { Audience } from "./Room";
import { ButtonLink } from "./ui";

const STEP =
  "grid size-14 place-items-center rounded-control transition-colors hover:bg-canvas " +
  "aria-disabled:cursor-not-allowed aria-disabled:text-soft/50 aria-disabled:hover:bg-transparent";

/** The headline stands on the stage. The room holds as many chairs as the event will. */
export function HomeRoom() {
  const [spots, setSpots] = useState(50);
  return (
    // The stage reaches up behind the header, which is 4rem tall.
    <section className="relative -mt-16 overflow-hidden bg-floor xl:min-h-205">
      <div data-audience className="absolute inset-x-0 top-0 h-200 max-xl:hidden">
        <Audience count={spots} size="wide" className="size-full overflow-visible" />
      </div>
      <div className="relative z-1 mx-auto flex max-w-4xl flex-col gap-5 px-5 pt-26 pb-8 sm:items-center sm:text-center xl:pt-30">
        <h1 className="text-[2.375rem] leading-[1.03] sm:text-5xl">Guests put down $5. They get it back when they show up.</h1>
        <p className="max-w-lg text-lg">
          You choose the deposit, from $1 to $20. You never hold the money, and you can’t keep it.
        </p>
        <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
          <div role="group" aria-label="Spots at your event" className="flex items-center justify-between rounded-control bg-white ring-1 ring-edge">
            <button type="button" aria-label="Fewer spots" className={STEP} aria-disabled={spots <= 10} onClick={() => setSpots(Math.max(10, spots - 10))}>
              <Minus aria-hidden className="size-5" />
            </button>
            <output className="min-w-24 text-center text-lg font-semibold tabular-nums">{spots} spots</output>
            <button type="button" aria-label="More spots" className={STEP} aria-disabled={spots >= 200} onClick={() => setSpots(Math.min(200, spots + 10))}>
              <Plus aria-hidden className="size-5" />
            </button>
          </div>
          <ButtonLink href={`/new?spots=${spots}`} look="dark" className="min-h-14">Create an event</ButtonLink>
        </div>
        <p className="text-sm">Test money only. Nothing here costs real dollars.</p>
      </div>
      <div data-audience className="mx-auto max-w-2xl xl:hidden">
        <Audience count={spots} size="narrow" className="block h-auto w-full overflow-visible" />
      </div>
    </section>
  );
}
