import { Clock, Eye, Users } from "lucide-react";
import type { Metadata } from "next";
import { DemoStart } from "@/components/DemoStart";
import { DepositRules } from "@/components/DepositRules";
import { ButtonLink, CARD, Fact } from "@/components/ui";
import deployments from "../../../deployments.json";

export const metadata: Metadata = { title: "Try the demo" };

export default function Page() {
  return (
    <main className="page grid flex-1 content-start items-start gap-x-16 gap-y-12 pt-6 pb-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:pt-12 lg:pb-22">
      <section className="flex flex-col items-start gap-6">
        <h1 className="text-3xl lg:text-4xl">See a whole event in five minutes</h1>
        <p className="max-w-prose text-lg text-soft">
          Save a spot, give it up, check someone in, and see where a no-show’s deposit goes.
        </p>
        <ul className="flex flex-col gap-4">
          <Fact icon={Users}>You’ll be the organizer and a guest at the same time.</Fact>
          <Fact icon={Clock}>
            The times are shortened: the event starts 3 minutes after you press the button, and can be closed a minute
            and a half after that.
          </Fact>
          <Fact icon={Eye}>Everything else is what real events use, on the Stellar test network.</Fact>
        </ul>
        <DemoStart />
        <p className="text-sm text-soft">Test money only</p>
      </section>
      <section className={CARD}>
        <h2 className="text-xl">Or look at one that’s finished</h2>
        <p className="mt-2 mb-3 text-soft">Each way a deposit can go, with the public record of it happening.</p>
        <DepositRules />
        <ButtonLink className="mt-4 w-full sm:w-auto" href={`/e/fast/${deployments.finishedDemo}`} look="quiet" size="medium">
          Open the finished event
        </ButtonLink>
      </section>
    </main>
  );
}
