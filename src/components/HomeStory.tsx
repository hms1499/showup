"use client";

import { useEffect, useRef, useState } from "react";
import { moneyIn, type Scene, seatIn, SPOTS } from "@/lib/home-story";
import { MovingRoom } from "./Room";
import { ButtonLink } from "./ui";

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

/** The headline and four steps scroll past one room, which shows the step being read. */
export function HomeStory() {
  // The opening shows the evening itself. No step is current until one is reached.
  const [step, setStep] = useState<Scene>();
  const scene = step ?? "door";
  const story = useRef<HTMLElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(true);

  // Next hides a page that was left and runs this again when it comes back, so the room catches up by itself.
  useEffect(() => {
    // A line a little below the middle: on a phone the room covers the upper half.
    const parts = [...story.current!.querySelectorAll<HTMLElement>("[data-part]")];
    // Two parts can be on the line at once, and leaving one of them has to bring the other back.
    const onLine = new Set<Element>();
    const watch = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) onLine[isIntersecting ? "add" : "delete"](target);
        const read = parts.findLast((part) => onLine.has(part));
        if (read) setStep(read.dataset.scene as Scene | undefined);
      },
      { rootMargin: "-60% 0px -39% 0px" },
    );
    parts.forEach((part) => watch.observe(part));
    // Large text or a high zoom can make the room cover the steps. It then scrolls away with the page.
    const measure = new ResizeObserver(() => setFits(room.current!.offsetHeight < innerHeight * 0.62));
    measure.observe(room.current!);
    return () => {
      watch.disconnect();
      measure.disconnect();
    };
  }, []);

  return (
    <section ref={story} data-story className="page pb-10 lg:[--room:calc(min(26.5rem,66svh)+4.5rem)] lg:grid lg:grid-cols-[minmax(0,1fr)_26.5rem] lg:gap-x-12 lg:pb-16">
      <div data-part className="flex flex-col items-start gap-5 pt-7 pb-8 lg:min-h-[calc(100svh-8rem)] lg:justify-center lg:py-0">
        <h1 className="text-display">
          <span className="inline-block">Guests put down $5.</span> <span className="inline-block">They get it back</span>{" "}
          <span className="inline-block">when they show up.</span>
        </h1>
        <p className="max-w-lg">You choose the deposit, from $1 to $20. You never hold the money, and you can’t keep it.</p>
        <ButtonLink href="/new">Create event</ButtonLink>
        <p className="text-sm text-soft">Test money only. Nothing here costs real dollars.</p>
      </div>

      {/* On a computer the room and its amounts, `--room` tall, stand in the middle of the window from the start. */}
      <div ref={room} className={`${fits ? "" : "max-lg:static"} sticky top-0 z-1 -mx-5 bg-white px-5 pt-3 pb-3 lg:top-[max(1.5rem,(100svh-var(--room))/2)] lg:mt-[max(1.25rem,(100svh-var(--room))/2-4rem)] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mx-0 lg:self-start lg:p-0`}>
        <div className="rounded-card bg-floor">
          <MovingRoom
            title="Open mic"
            capacity={SPOTS}
            stateOf={(spot) => seatIn(scene, spot)}
            className="mx-auto h-[min(36svh,21rem)] max-w-full lg:h-[min(26.5rem,66svh)]"
          />
        </div>
        <Amounts scene={scene} />
      </div>

      <ol className="lg:col-start-1">
        {STEPS.map(({ scene: own, title, text }) => (
          <li key={own} data-part data-scene={own} className="flex min-h-[46svh] flex-col justify-center gap-2 lg:min-h-[44svh]">
            <h2 className={`text-section transition-colors duration-300 ${step === own ? "" : "text-soft"}`}>{title}</h2>
            <p className="max-w-prose text-soft">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Amounts({ scene }: { scene: Scene }) {
  const { held, back, fund, you } = moneyIn(scene);
  return (
    <div role="group" aria-label="Where the deposits are" className="mt-3 lg:mt-5">
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(4.25rem,1fr))] gap-2">
        {Object.entries({ Held: held, "Back to guests": back, "To the fund": fund, "To you": you }).map(([name, dollars]) => (
          <div key={name} className="flex flex-col-reverse justify-end">
            <dt className="text-sm leading-tight text-soft">{name}</dt>
            <dd className="text-card font-bold tracking-tight tabular-nums lg:text-section">${dollars}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
