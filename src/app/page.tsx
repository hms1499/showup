import type { Viewport } from "next";
import { DepositRules } from "@/components/DepositRules";
import { HomeStory } from "@/components/HomeStory";
import { HomeViews } from "@/components/HomeViews";
import { RecentEvents } from "@/components/RecentEvents";
import { Chair } from "@/components/Room";
import { ButtonLink, Fold } from "@/components/ui";

// White like the top of this page.
export const viewport: Viewport = { themeColor: "#ffffff" };

const QUESTIONS = [
  ["Where do guests get USDC?", "From Circle’s faucet, for free. It sends testnet USDC to their Stellar wallet, such as Freighter, and they send it on to their ShowUp account. It’s worth nothing, and the fund is simulated."],
  ["What if someone came but wasn’t checked in?", "You can still check them in until 24 hours after the event ends. After that the deposit goes to the fund, and there’s no dispute process."],
  ["Has the code been audited?", "No. Real money would first need an audit and legal advice in each country. The source code is public."],
];

const HALVES = "page grid gap-x-16 gap-y-7 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]";

export default function Home() {
  return (
    // White reaches up behind the header, which is 4rem tall.
    <main className="-mt-16 flex-1 bg-white pt-16">
      <HomeStory />
      <RecentEvents />

      <section className="bg-canvas py-14 lg:py-20">
        <div className="page">
          <h2 className="mb-8 text-section">What you and your guests see</h2>
          <HomeViews />
        </div>
      </section>

      <section className={`${HALVES} pt-14 lg:pt-20`}>
        <div>
          <h2 className="text-section">
            <span className="block">Five ways a deposit ends.</span> <span className="block">None of them pays you.</span>
          </h2>
          <p className="mt-3 text-soft">Each link opens the transaction on stellar.expert, a public explorer of the Stellar test network.</p>
        </div>
        <DepositRules />
      </section>

      <section className={`${HALVES} py-14 lg:py-20`}>
        <h2 className="text-section">Before you ask</h2>
        <div className="divide-y divide-line border-y border-line *:py-1.5">
          {QUESTIONS.map(([question, answer]) => (
            <Fold key={question} title={question}><p className="text-soft">{answer}</p></Fold>
          ))}
        </div>
      </section>

      <section className="overflow-hidden bg-floor pt-14 lg:pt-20">
        <div className="page flex flex-wrap items-center justify-between gap-x-16 gap-y-6">
          <div>
            <h2 className="text-section">Run a whole event in five minutes</h2>
            <p className="mt-3">You play both sides: the guest and the person at the door.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/demo">Try the demo</ButtonLink>
            <ButtonLink href="/new" look="soft">Create event</ButtonLink>
          </div>
        </div>
        <div aria-hidden className="mt-10 flex justify-center gap-1.5">
          {Array.from({ length: 17 }, (_, i) => <Chair key={i} state={i === 8 ? "marked" : "free"} className="size-18 shrink-0" />)}
        </div>
      </section>
    </main>
  );
}
