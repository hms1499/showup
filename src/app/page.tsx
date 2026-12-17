import { ChevronDown, CircleCheck, Play } from "lucide-react";
import { DepositRules } from "@/components/DepositRules";
import { RecentEvents } from "@/components/RecentEvents";
import { SeatKey, SeatMap, type SeatState } from "@/components/SeatMap";
import { ButtonLink, CARD } from "@/components/ui";

// A room on the night: most people came, two seats stayed empty.
const room = (spot: number): SeatState => (spot === 8 || spot === 23 ? "taken" : spot > 26 ? "free" : "here");

/** One seat, followed through an evening. */
const STEPS = [
  {
    seat: "bg-taken text-white",
    title: "Save a spot",
    text: "A guest opens the link and puts down $1 to $20. Their device’s screen lock is the whole account, so there’s no card to enter and nothing to install.",
  },
  {
    seat: "bg-mine text-ink",
    title: "Show up",
    text: "The organizer scans the ticket with a phone or laptop, or picks the spot from a list. The line doesn’t wait for the network.",
  },
  {
    seat: "bg-here text-white",
    title: "Get it back",
    text: "The deposit returns on its own within seconds of check-in. There’s nothing to claim and nobody to ask.",
  },
];

const SIDES = [
  {
    title: "If you run events",
    points: [
      "Create an event for up to 200 people and share one link.",
      "See who has a spot and who has arrived, seat by seat.",
      "Send helpers a door link so they can check people in too.",
      "Cancel if you have to. Every guest gets the deposit back.",
    ],
  },
  {
    title: "If you’re a guest",
    points: [
      "Save your spot with your device’s screen lock.",
      "Change of plans? Give the spot up to 24 hours before the start and get the deposit back.",
      "Save the ticket as an image, and it works at the door without signing in.",
      "Your name never goes online. It exists only inside your ticket.",
    ],
  },
];

const QUESTIONS = [
  ["Is this real money?", "No. ShowUp runs on the Stellar test network with test dollars that are worth nothing. Each account can claim 100 a day."],
  ["Can the organizer keep my deposit?", "No. A contract holds it, and no function in that contract pays the organizer. The rules can’t be changed while it holds money, because it has no admin and can’t be upgraded."],
  ["What if I came but wasn’t checked in?", "Ask the organizer. They can still check you in until 24 hours after the event ends. After that the deposit goes to the event’s fund, and there’s no dispute process."],
  ["What if nobody gets checked in?", "Then everyone gets their deposit back, 24 hours after the event ends."],
  ["Where do no-show deposits go?", "To a fund that was fixed when the contract was deployed. Organizers can’t add their own address. In this version the fund is simulated."],
  ["Has the code been audited?", "No. Real money would first need an audit and legal advice in each country. The source code is public."],
];

export default function Home() {
  return (
    <main className="flex-1">
      <section data-ink-top className="on-ink bg-ink text-white">
        <div className="page grid items-center gap-x-16 gap-y-12 pt-10 pb-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:pt-16 lg:pb-24">
          <div className="flex flex-col items-start gap-6">
            <h1 className="text-4xl lg:text-5xl">
              <span className="block">Put down a deposit to save your spot.</span>{" "}
              <span className="block">Show up and get it back.</span>
            </h1>
            <p className="max-w-xl text-lg text-white/85">
              Free events fill up with people who never come. With ShowUp, each guest puts down a few dollars and gets
              them back at the door. The organizer never holds the money and can’t take it.
            </p>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <ButtonLink href="/new">Create an event</ButtonLink>
              <ButtonLink href="/demo" look="quiet" icon={Play}>Try the 5-minute demo</ButtonLink>
            </div>
            <p className="text-sm text-white/80">Test money only. Nothing here costs real dollars.</p>
          </div>
          <figure className="flex flex-col gap-5 [&_[role=img]]:grid-cols-6">
            <SeatMap capacity={30} stateOf={room} label="An example room where 24 of 26 guests showed up" onInk arriving />
            <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
              <span>An example room: 24 of 26 guests came.</span>
              <SeatKey onInk items={[["here", "Deposit returned"], ["taken", "Didn’t come"], ["free", "Free"]]} />
            </figcaption>
          </figure>
        </div>
      </section>

      <RecentEvents />

      <section className="page py-16 lg:py-24">
        <h2 className="text-3xl lg:text-4xl">One seat, one evening</h2>
        <ol className="relative mt-10 grid gap-10 lg:mt-14 lg:grid-cols-3 lg:gap-12">
          {STEPS.map(({ seat, title, text }, i) => (
            <li key={title} className="relative flex gap-5 lg:flex-col lg:gap-6">
              {/* The evening runs on from one state of the seat to the next. */}
              {i < STEPS.length - 1 && (
                <span
                  aria-hidden
                  className="absolute top-16 -bottom-10 left-8 w-0.5 -translate-x-1/2 bg-line lg:top-12 lg:right-[-3rem] lg:bottom-auto lg:left-24 lg:h-0.5 lg:w-auto lg:translate-x-0"
                />
              )}
              <span aria-hidden className={`seat relative size-16 shrink-0 text-2xl lg:size-24 lg:text-3xl ${seat}`}>19</span>
              <div>
                <h3 className="text-xl">{title}</h3>
                <p className="mt-2 max-w-prose text-soft">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-line bg-white">
        <div className="page grid gap-x-16 gap-y-8 py-16 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:py-24">
          <div>
            <h2 className="text-3xl lg:text-4xl">Five ways out, and none lead to the organizer</h2>
            <p className="mt-5 max-w-prose text-lg text-soft">
              A deposit can leave the contract in these ways and no others. Each one links to a public record of it
              happening on the test network.
            </p>
          </div>
          <DepositRules />
        </div>
      </section>

      <section className="page grid gap-x-16 gap-y-12 py-16 lg:grid-cols-2 lg:py-24">
        {SIDES.map(({ title, points }) => (
          <div key={title}>
            <h2 className="text-2xl lg:text-3xl">{title}</h2>
            <ul className="mt-6 flex flex-col gap-4 text-lg">
              {points.map((point) => (
                <li key={point} className="flex gap-3">
                  <CircleCheck aria-hidden className="mt-0.5 size-6 shrink-0 text-here" />
                  {point}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="page grid gap-x-16 gap-y-6 pb-16 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:pb-24">
        <h2 className="text-3xl lg:text-4xl">Fair questions</h2>
        <div className={`${CARD} divide-y divide-line py-1! sm:py-2!`}>
          {QUESTIONS.map(([question, answer], i) => (
            <details key={question} open={i === 0} className="group">
              <summary className="flex min-h-14 items-center justify-between gap-4 py-3 text-lg font-semibold">
                {question}
                <ChevronDown aria-hidden className="size-5 shrink-0 text-soft transition-transform group-open:rotate-180" />
              </summary>
              <p className="max-w-prose pb-5 text-soft">{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="bg-mine">
        <div className="page flex flex-col items-start gap-x-16 gap-y-6 py-14 md:flex-row md:items-center md:justify-between lg:py-20">
          <h2 className="max-w-2xl text-3xl lg:text-4xl">See a whole event happen in five minutes, from both sides</h2>
          <ButtonLink href="/demo" look="dark" icon={Play}>Start with the demo</ButtonLink>
        </div>
      </section>
    </main>
  );
}
