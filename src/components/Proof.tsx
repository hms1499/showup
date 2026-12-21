import { ArrowUpRight } from "lucide-react";
import { contractIdFor, type Instance } from "@/lib/config";
import { TEXT_ACTION } from "./ui";

const EXPLORER = "https://stellar.expert/explorer/testnet";

/** The public record behind what the page says: one transaction, or all of them. */
export function Proof({ instance, hash }: { instance: Instance; hash?: string }) {
  return (
    <a
      className={`${TEXT_ACTION} text-sm`}
      aria-label="Public record on stellar.expert, opens in a new tab"
      href={hash ? `${EXPLORER}/tx/${hash}` : `${EXPLORER}/contract/${contractIdFor(instance)}`}
      target="_blank"
      rel="noreferrer"
    >
      Public record
      <ArrowUpRight aria-hidden className="size-4" />
    </a>
  );
}
