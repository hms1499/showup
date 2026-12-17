import { ArrowUpRight } from "lucide-react";
import deployments from "../../deployments.json";
import { TEXT_ACTION } from "./ui";

/** Each way a deposit can leave the contract, with a transaction that did it. */
export function DepositRules() {
  return (
    <ul className="border-t border-line">
      {deployments.proofs.map(({ rule, hash }) => (
        <li key={hash} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 border-b border-line py-2 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_auto]">
          {/* "A guest showed up, and got the deposit back": the second half is the next column. */}
          <span className="font-semibold max-sm:pt-1">{rule.split(/, (?:and|so) /)[0]}</span>
          <span className="text-soft max-sm:col-start-1 max-sm:row-start-2 max-sm:pb-1">
            {rule.endsWith("went to the fund") ? "To the event’s fund" : "Back to the guest"}
          </span>
          <a
            className={`${TEXT_ACTION} text-sm max-sm:row-span-2`}
            href={`https://stellar.expert/explorer/testnet/tx/${hash}`}
            target="_blank"
            rel="noreferrer"
            aria-label={`View proof: ${rule}`}
          >
            View proof
            <ArrowUpRight aria-hidden className="size-4" />
          </a>
        </li>
      ))}
    </ul>
  );
}
