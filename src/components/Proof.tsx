import { ArrowUpRight } from "lucide-react";
import { TEXT_ACTION } from "./ui";

const EXPLORER = "https://stellar.expert/explorer/testnet";

/** The public record behind what the page says: one transaction, or everything one address did. */
export function Proof({ hash, address, children = "Public record" }: { hash?: string; address: string; children?: string }) {
  return (
    <a
      className={`${TEXT_ACTION} text-sm`}
      aria-label={`${children} on stellar.expert, opens in a new tab`}
      href={hash ? `${EXPLORER}/tx/${hash}` : `${EXPLORER}/${address.startsWith("G") ? "account" : "contract"}/${address}`}
      target="_blank"
      rel="noreferrer"
    >
      {children}
      <ArrowUpRight aria-hidden className="size-4" />
    </a>
  );
}
