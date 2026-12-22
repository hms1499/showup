import { Clock, Eye, Users, Wallet } from "lucide-react";
import type { Metadata } from "next";
import { DemoStart } from "@/components/DemoStart";
import { Room, type SeatState } from "@/components/Room";
import { ButtonLink, CARD, Fact } from "@/components/ui";
import { finishedSummary } from "@/lib/demo";
import { finishedRoom } from "@/lib/server/finished-room";
import deployments from "../../../deployments.json";

export const metadata: Metadata = { title: "Try the demo" };

export default async function Page() {
  const finished = await finishedRoom().catch(() => null);
  const seats = new Map(finished?.seats);
  return (
    <main className="page grid flex-1 content-start gap-5 pt-6 pb-16 lg:grid-cols-2 lg:gap-8 lg:pt-12 lg:pb-22">
      <div className="lg:col-span-2">
        <h1 className="text-page">See a whole event in five minutes</h1>
        <p className="mt-3 max-w-prose text-soft">
          Save a spot, give it up, check someone in, and see where a no-show’s deposit goes.
        </p>
      </div>
      <section className={`${CARD} flex min-w-0 flex-col items-start gap-6`}>
        <h2 className="text-card">Run one yourself</h2>
        <ul className="flex flex-col gap-4">
          <Fact icon={Users}>You’ll be the organizer and a guest at the same time.</Fact>
          <Fact icon={Clock}>
            The times are shortened: the event starts 3 minutes after you press the button, and can be closed a minute
            and a half after that.
          </Fact>
          <Fact icon={Eye}>Everything else is what real events use, on the Stellar test network.</Fact>
          <Fact icon={Wallet}>You need $5 in testnet USDC first. Getting it takes a few minutes, before the clock starts.</Fact>
        </ul>
        <DemoStart />
      </section>
      <section className={`${CARD} flex min-w-0 flex-col items-start`}>
        <h2 className="text-card">Or look at one that’s finished</h2>
        {finished && (
          <>
            <div className="mx-auto mt-4 w-full max-w-xs">
              <Room
                title={finished.title}
                capacity={finished.capacity}
                stateOf={(spot): SeatState => (seats.get(spot) === "CheckedIn" ? "here" : seats.has(spot) ? "taken" : "free")}
                label={`${finished.title}, as it ended`}
              />
            </div>
            <p className="mt-3 text-soft">{finishedSummary(finished.seats.map(([, status]) => status))}</p>
          </>
        )}
        <ButtonLink className="mt-4 w-full sm:w-auto" href={`/e/fast/${deployments.finishedDemo}`} look="soft" size="medium">
          Open the finished event
        </ButtonLink>
      </section>
    </main>
  );
}
