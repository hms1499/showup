"use client";

import { useEffect, useRef, useState } from "react";
import { moneyIn, type Scene, seatIn, SPOTS, WIDE_ROOM } from "@/lib/home-story";
import { planRoom } from "@/lib/room";
import { MovingRoom } from "./Room";
import { SideScroll } from "./SideScroll";
import { ButtonLink } from "./ui";
import { useCount } from "./useCount";

/** One example event, from the link to the day after. */
const STEPS: { scene: Scene; title: string; text: string }[] = [
  {
    scene: "link",
    title: "You share one link.",
    text: "Every chair is free. Guests need no seed phrase and pay no fees, and their screen lock is the whole account.",
  },
  {
    scene: "ticket",
    title: "A guest puts down $5 and gets spot 19.",
    text: "The $5 is testnet USDC, which the guest first sends from their wallet to their ShowUp account. If plans change, the guest can give the spot up until a day before the start, and the $5 goes back.",
  },
  {
    scene: "door",
    title: "You scan the ticket, and the $5 goes back.",
    text: "It returns on its own within seconds. Helpers can scan too, and the line doesn’t wait for the network.",
  },
  {
    scene: "after",
    title: "Two chairs stayed empty.",
    text: "A day after the end, anyone can close the event. Those two deposits then go to its fund.",
  },
];

// The opening fills the room once: when each scene starts, in milliseconds.
const OPENING: [number, Scene][] = [[1100, "ticket"], [2800, "door"]];
const SQUARE_ROOM = { width: 400, height: 400, ...planRoom("Open mic", SPOTS) };

/** The headline, then one room and four steps. Pressing a step shows it in the room. */
export function HomeStory() {
  const [scene, setScene] = useState<Scene>("link");
  const list = useRef<HTMLDivElement>(null);
  const opened = useRef(false);
  const section = useRef<HTMLElement>(null);
  const timers = useRef<number[]>([]);

  // Next hides a page that was left and runs this again when it comes back. What was chosen then stays.
  useEffect(() => {
    if (opened.current) return void (section.current!.dataset.motion = "done");
    const scenes = matchMedia("(prefers-reduced-motion: reduce)").matches ? ([[0, "door"]] as typeof OPENING) : OPENING;
    timers.current = scenes.map(([after, next]) => window.setTimeout(() => {
      opened.current = next === "door";
      setScene(next);
    }, after));
    return () => timers.current.forEach(clearTimeout);
  }, []);

  // On a phone the steps pass by sideways, and the one shown comes to the middle.
  useEffect(() => {
    const step = list.current!.querySelector<HTMLElement>(`[data-scene="${scene}"]`)!;
    const row = step.parentElement!;
    row.scrollTo({ left: step.offsetLeft - (row.clientWidth - step.offsetWidth) / 2 });
  }, [scene]);

  /** Whoever touches the steps takes over from the opening. */
  const takeOver = () => {
    opened.current = true;
    timers.current.forEach(clearTimeout);
  };

  return (
    <section ref={section} data-story data-motion="go" className="page pt-7 pb-14 lg:pb-24">
      <div className="flex flex-col items-center gap-5 text-center lg:gap-4">
        <h1 className="text-display tracking-[-0.04em]">
          <span className="inline-block go:animate-arrive lg:block">Guests put down $5.</span> <span className="inline-block go:animate-arrive [--wait:90ms]">They get it back</span>{" "}
          <span className="inline-block go:animate-arrive [--wait:90ms]">when they show up.</span>
        </h1>
        <p className="max-w-lg go:animate-arrive [--wait:180ms] lg:max-w-none">You choose the deposit, from $1 to $20. You never hold the money, and you can’t keep it.</p>
        <div className="go:animate-arrive [--wait:260ms]"><ButtonLink href="/new">Create event</ButtonLink></div>
        <p className="text-sm text-soft go:animate-arrive [--wait:340ms]">Test money only. Nothing here costs real dollars.</p>
      </div>

      <div className="mt-8 overflow-hidden rounded-card bg-floor go:animate-arrive [--wait:420ms] lg:mt-6">
        <MovingRoom {...SQUARE_ROOM} stateOf={(spot) => seatIn(scene, spot)} className="mx-auto h-[min(36svh,21rem)] max-w-full md:hidden" />
        <MovingRoom {...WIDE_ROOM} stateOf={(spot) => seatIn(scene, spot)} className="w-full max-md:hidden" />
        <Amounts scene={scene} />
      </div>

      <div ref={list} onPointerDown={takeOver} className="mt-4">
        <SideScroll
          aria-label="One evening in four steps"
          className="relative -mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-2 motion-safe:scroll-smooth lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-6 lg:overflow-visible lg:px-0"
        >
          {STEPS.map(({ scene: own, title, text }) => (
            <li
              key={own}
              data-scene={own}
              className="relative w-[min(19rem,80vw)] shrink-0 snap-center border-t-3 border-line pt-4 pb-1 transition-colors duration-300 hover:border-soft lg:w-auto"
            >
              {/* The line fills from the left as the step begins. */}
              <span aria-hidden className={`absolute inset-x-0 -top-0.75 h-0.75 origin-left bg-ink transition-[scale] duration-600 ease-out ${scene === own ? "" : "scale-x-0"}`} />
              <h2 className="text-card">
                {/* The whole step can be pressed. */}
                <button
                  type="button"
                  aria-pressed={scene === own}
                  onClick={() => {
                    takeOver();
                    setScene(own);
                  }}
                  className="text-left transition-colors duration-300 after:absolute after:inset-0 not-aria-pressed:text-soft"
                >
                  {title}
                </button>
              </h2>
              <p className="mt-2 text-sm text-soft">{text}</p>
            </li>
          ))}
        </SideScroll>
      </div>
    </section>
  );
}

function Amounts({ scene }: { scene: Scene }) {
  const { held, back, fund, you } = useCount(moneyIn(scene), 5);
  return (
    <div role="group" aria-label="Where the deposits are" className="bg-stage px-4 py-3 lg:px-6">
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(4.25rem,1fr))] gap-x-2 gap-y-3 lg:gap-6">
        {Object.entries({ Held: held, "Back to guests": back, "To the fund": fund, "To you": you }).map(([name, dollars]) => (
          <div key={name} className="flex flex-col-reverse justify-end gap-x-2.5 lg:flex-row-reverse lg:items-baseline">
            <dt className="text-sm leading-tight">{name}</dt>
            <dd className="text-card font-bold tracking-tight tabular-nums lg:text-section">${dollars}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
