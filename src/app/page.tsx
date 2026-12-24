import type { Viewport } from "next";
import { DepositRules } from "@/components/DepositRules";
import { Enter } from "@/components/Enter";
import { HomePlan } from "@/components/HomePlan";
import { HomeStory } from "@/components/HomeStory";
import { HomeViews } from "@/components/HomeViews";
import { RecentEvents } from "@/components/RecentEvents";
import { Chair } from "@/components/Room";
import { ButtonLink, Fold } from "@/components/ui";

// White like the top of this page.
export const viewport: Viewport = { themeColor: "#ffffff" };

const QUESTIONS = [
  ["Where do guests get USDC?", "From Circle’s faucet, for free. It sends testnet USDC to their Stellar wallet, such as Varial (formerly Freighter), and they send it on to their ShowUp account. It’s worth nothing, and the fund is simulated."],
  ["What does a guest need?", "A browser with passkeys, such as Chrome, Safari or Edge, and USDC for the deposit. There’s no seed phrase, and ShowUp pays the network fees."],
  ["What if someone came but wasn’t checked in?", "You can still check them in until 24 hours after the event ends. After that the deposit goes to the fund, and there’s no dispute process."],
  ["Can I change an event later?", "No. Once it’s created, nothing about it can be changed, so guests keep the terms they agreed to. If you cancel it, every deposit still held goes back to its guest."],
  ["Could an organizer cheat?", "They could leave out someone who came, but they’d gain nothing: that deposit goes to the fund, never to them."],
  ["Has the code been audited?", "No. Real money would first need an audit and legal advice in each country. The source code is public."],
];

export default function Home() {
  return (
    // White reaches up behind the header, which is 4rem tall.
    <main className="-mt-16 flex-1 bg-white pt-16">
      <HomeStory />
      <RecentEvents />

      <section className="border-t border-line">
        <div className="page py-14 lg:py-24"><HomePlan /></div>
      </section>

      <section className="bg-canvas py-14 lg:py-24">
        <div className="page">
          <h2 className="mb-8 text-center text-page lg:mb-14">What you and your guests see</h2>
          <Enter><HomeViews /></Enter>
        </div>
      </section>

      <section className="bg-ink py-14 text-white lg:py-24">
        <div className="page">
          <h2 className="mb-8 text-page lg:mb-12">
            <span className="block">Five ways a deposit ends.</span> <span className="block">None of them pays you.</span>
          </h2>
          <Enter><DepositRules /></Enter>
          <p className="mt-6 max-w-prose text-sm text-white/75">
            The contract has no function that pays the organizer. Each row opens a transaction on stellar.expert, a public explorer of the Stellar test network.
          </p>
        </div>
      </section>

      <section className="page grid gap-x-16 gap-y-8 py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:py-24">
        <h2 className="text-page">Before you ask</h2>
        <div className="divide-y divide-line border-y border-line *:py-2.5">
          {QUESTIONS.map(([question, answer]) => (
            <Fold key={question} title={question}><p className="max-w-prose text-soft">{answer}</p></Fold>
          ))}
        </div>
      </section>

      <section className="bg-floor pt-14 lg:pt-24">
        <div className="page">
          <div className="text-center">
            <h2 className="text-page">Run a whole event in five minutes</h2>
            <p className="mt-3">You play both sides: the guest and the person at the door.</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <ButtonLink href="/demo">Try the demo</ButtonLink>
              <ButtonLink href="/new" look="soft">Create event</ButtonLink>
            </div>
          </div>
          {/* Whole chairs, inside the page's edges: five on a phone, eleven from 768 px. */}
          <Enter>
            <div aria-hidden data-chairs className="mt-10 grid grid-cols-5 justify-items-center md:grid-cols-11 lg:mt-14">
              {Array.from({ length: 11 }, (_, i) => (
                <Chair key={i} state={i === 5 ? "arrived" : "free"} lively={i === 5} className={`w-full max-w-24 ${i < 3 || i > 7 ? "max-md:hidden" : ""}`} />
              ))}
            </div>
          </Enter>
        </div>
      </section>
    </main>
  );
}
