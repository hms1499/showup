import { DepositRules } from "@/components/DepositRules";
import { HomeRoom } from "@/components/HomeRoom";
import { RecentEvents } from "@/components/RecentEvents";
import { Room } from "@/components/Room";
import { StoryArt } from "@/components/StoryArt";
import { firstFundName } from "@/lib/server/finished-room";
import { ButtonLink } from "@/components/ui";

/** One example event, told by its chairs. */
const STORY: { when: string; step: "link" | "ticket" | "door" | "empty"; title: string; text: string }[] = [
  {
    when: "Mon 11 Jan",
    step: "link",
    title: "You share one link.",
    text: "Every chair is free. Guests need no seed phrase and pay no fees, and their screen lock is the whole account.",
  },
  {
    when: "Tue 12 Jan",
    step: "ticket",
    title: "A guest puts down $5 and gets spot 19.",
    text: "If plans change, the guest can give the spot up until a day before the start, and the $5 goes back.",
  },
  {
    when: "Wed 20 Jan",
    step: "door",
    title: "You scan the ticket, and the $5 goes back.",
    text: "It returns on its own within seconds. Helpers can scan too, and the line doesn’t wait for the network.",
  },
  {
    when: "Thu 21 Jan",
    step: "empty",
    title: "Two chairs stayed empty.",
    text: "A day after the end, anyone can close the event. Those two deposits then go to its fund, never to you.",
  },
];

// Their names and sizes give five different rooms.
const ROOMS: [title: string, capacity: number, taken: number][] = [
  ["Clay night", 30, 24],
  ["Founders’ breakfast", 12, 11],
  ["Open mic", 25, 21],
  ["Supper with strangers", 10, 8],
  ["Rust meetup", 48, 41],
];

const QUESTIONS = [
  ["Is this real money?", "No. ShowUp runs on the Stellar test network with Circle’s testnet USDC, which is worth nothing, and the fund is simulated."],
  ["What if someone came but wasn’t checked in?", "You can still check them in until 24 hours after the event ends. After that the deposit goes to the fund, and there’s no dispute process."],
  ["Has the code been audited?", "No. Real money would first need an audit and legal advice in each country. The source code is public."],
];

export default async function Home() {
  const fund = await firstFundName().catch(() => undefined);
  return (
    <main className="flex-1 bg-white">
      <HomeRoom />
      <RecentEvents />

      <section className="page py-16 lg:py-22">
        <h2 className="text-2xl">One event, from the link to the day after</h2>
        <ol className="mt-8">
          {STORY.map(({ when, step, title, text }) => (
            <li key={when} className="grid grid-cols-[minmax(0,1fr)] items-center gap-x-7 gap-y-3 border-t border-line py-5 md:grid-cols-[8rem_minmax(0,18rem)_minmax(0,1fr)]">
              <span className="text-soft">{when}</span>
              <StoryArt step={step} fund={fund} />
              <div>
                <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
                <p className="mt-1 max-w-prose text-soft">{text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="text-sm text-soft">An example event with a $5 deposit.</p>
      </section>

      <section className="bg-canvas py-16 lg:py-22">
        <div className="page">
          <h2 className="text-2xl">Every event draws its own room</h2>
          <p className="mt-3 max-w-xl text-lg text-soft">
            There’s no cover to design. The name and the number of spots decide the room and its color, and chairs fill
            in as people sign up.
          </p>
        </div>
        {/* On a phone the rooms pass by sideways. */}
        <ul
          tabIndex={0}
          aria-label="Example rooms"
          className="page mt-9 grid snap-x auto-cols-[min(70vw,15rem)] grid-flow-col gap-5 overflow-x-auto pb-2 lg:auto-cols-fr"
        >
          {ROOMS.map(([title, capacity, taken]) => (
            <li key={title} className="snap-center">
              <Room
                {...{ title, capacity }}
                label={`${title}: ${taken} of ${capacity} spots taken`}
                stateOf={(spot) => (spot > taken ? "free" : (spot * 37) % 100 < 82 ? "here" : "taken")}
              />
              <p className="mt-3 font-semibold">{title}</p>
              <p className="text-sm text-soft">{capacity} spots, {taken} taken</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="page py-16 lg:py-22">
        <h2 className="text-2xl">
          <span className="block">Five ways a deposit ends.</span> <span className="block">None of them pays you.</span>
        </h2>
        <p className="mt-3 max-w-xl text-lg text-soft">Each link opens the transaction on stellar.expert, a public explorer of the Stellar test network.</p>
        <div className="mt-7">
          <DepositRules />
        </div>
        <div className="mt-16 grid gap-x-10 gap-y-8 md:grid-cols-3">
          {QUESTIONS.map(([question, answer]) => (
            <div key={question}>
              <h3 className="text-lg font-semibold tracking-tight">{question}</h3>
              <p className="mt-2 text-soft">{answer}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-floor">
        <div className="page flex flex-col items-start gap-x-16 gap-y-6 py-14 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl">Run a whole event in five minutes</h2>
            <p className="mt-2 text-lg">You play both sides: the guest and the person at the door.</p>
          </div>
          <ButtonLink href="/demo" look="dark" className="min-h-14">Try the demo</ButtonLink>
        </div>
      </section>
    </main>
  );
}
