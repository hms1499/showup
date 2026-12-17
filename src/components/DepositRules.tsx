import { ArrowUpRight } from "lucide-react";
import deployments from "../../deployments.json";
import { Chip, TEXT_ACTION } from "./ui";

/** Each way a deposit can leave the contract, with a transaction that did it. */
export function DepositRules() {
  return (
    <ul className="divide-y divide-line">
      {deployments.proofs.map(({ rule, hash }) => {
        const toFund = rule.endsWith("went to the fund");
        return (
          <li key={hash} className="flex flex-col gap-x-6 gap-y-1 py-3 sm:flex-row sm:items-center">
            <span className="min-w-0 flex-1">{rule}</span>
            <span className="flex items-center justify-between gap-4">
              <Chip tone={toFund ? "warning" : "good"}>{toFund ? "To the fund" : "Back to the guest"}</Chip>
              <a
                className={`${TEXT_ACTION} text-sm`}
                href={`https://stellar.expert/explorer/testnet/tx/${hash}`}
                target="_blank"
                rel="noreferrer"
                aria-label={`View proof: ${rule}`}
              >
                View proof
                <ArrowUpRight aria-hidden className="size-4" />
              </a>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
