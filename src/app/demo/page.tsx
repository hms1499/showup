import type { Metadata } from "next";
import { DemoStart } from "@/components/DemoStart";
import { ButtonLink, TEXT_ACTION } from "@/components/ui";
import deployments from "../../../deployments.json";

export const metadata: Metadata = { title: "Try the demo" };

const proofs: { rule: string; hash: string }[] = deployments.proofs;

export default function Page() {
  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-x-16 gap-y-12 px-5 pt-4 pb-16 lg:grid-cols-2 lg:pt-14">
      <section className="flex flex-col items-start gap-5">
        <h1 className="text-2xl lg:text-3xl">See a whole event in five minutes</h1>
        <p className="max-w-prose lg:text-lg">
          You’ll be the organizer and a guest at the same time. Save a spot, give it up, check someone in, and see where
          a no-show’s deposit goes.
        </p>
        <p className="max-w-prose">
          The times are shortened: the event starts 3 minutes after you press the button, and can be closed a minute
          and a half after that. Everything else is what real events use, on the Stellar test network.
        </p>
        <DemoStart />
        <p className="text-sm">Test money only</p>
      </section>
      {proofs.length > 0 && (
        <section className="flex flex-col items-start gap-5 rounded-panel bg-pale p-6 lg:p-8">
          <h2 className="text-xl">Or look at one that’s finished</h2>
          <p>Each way a deposit can go, with the public record of it happening.</p>
          <ul className="w-full">
            {proofs.map(({ rule, hash }) => (
              <li key={hash} className="flex items-center justify-between gap-4 border-t-2 border-white py-1">
                <span>{rule}</span>
                <a
                  className={`${TEXT_ACTION} shrink-0 text-sm`}
                  href={`https://stellar.expert/explorer/testnet/tx/${hash}`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`View proof: ${rule}`}
                >
                  View proof
                </a>
              </li>
            ))}
          </ul>
          <ButtonLink href={`/e/fast/${deployments.finishedDemo}`} look="dark">Open the finished event</ButtonLink>
        </section>
      )}
    </main>
  );
}
