import { ArrowUpRight } from "lucide-react";
import deployments from "../../deployments.json";

const toFund = ({ rule }: { rule: string }) => rule.endsWith("went to the fund");
const FUND = deployments.proofs.filter(toFund);
const GUEST = deployments.proofs.filter((proof) => !toFund(proof));

/** Each way a deposit can leave the contract, with a transaction that did it, by who gets it. */
export function DepositRules() {
  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <div>
        <Count number={GUEST.length}>go back to the guest</Count>
        <Records proofs={GUEST} className="sm:grid-cols-2" />
      </div>
      <div>
        <Count number={FUND.length}>goes to the event’s fund</Count>
        <Records proofs={FUND} />
      </div>
      <div>
        <Count number={0}>go to you</Count>
        <p className="border-t border-line pt-4 text-soft">The contract has no function that pays the organizer.</p>
      </div>
    </div>
  );
}

function Count({ number, children }: { number: number; children: string }) {
  return (
    <h3 className="mb-5 text-card">
      <span className="mb-2 block text-display">{number}</span> {children}
    </h3>
  );
}

function Records({ proofs, className = "" }: { proofs: typeof deployments.proofs; className?: string }) {
  return (
    <ul className={`grid gap-x-8 ${className}`}>
      {proofs.map(({ rule, hash }) => (
        <li key={hash} className="border-t border-line">
          <a
            className="flex h-full min-h-14 items-center justify-between gap-3 py-2 font-semibold underline-offset-4 hover:underline"
            href={`https://stellar.expert/explorer/testnet/tx/${hash}`}
            target="_blank"
            rel="noreferrer"
            aria-label={`Public record of ${rule} on stellar.expert, opens in a new tab`}
          >
            {/* "A guest showed up, and got the deposit back": the second half is the heading. */}
            {rule.split(/, (?:and|so) /)[0]}
            <ArrowUpRight aria-hidden className="size-5 shrink-0" />
          </a>
        </li>
      ))}
    </ul>
  );
}
