import Link from "next/link";
import { CONFIG } from "@/lib/config";
import { Logo } from "./Logo";

const LINK = "inline-flex sm:whitespace-nowrap min-h-11 items-center font-semibold underline-offset-4 hover:underline";

export function Footer() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="page flex flex-col gap-x-16 gap-y-6 py-10 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-md">
          <Logo />
          <p className="mt-2 text-sm text-soft">
            ShowUp runs on the Stellar test network. No real money is involved, and the contracts aren’t audited.
          </p>
        </div>
        <nav aria-label="More" className="grid grid-cols-2 gap-x-6 sm:flex">
          <Link className={LINK} href="/new">Create event</Link>
          <Link className={LINK} href="/demo">Demo</Link>
          <a className={LINK} href="https://github.com/hms1499/showup" target="_blank" rel="noreferrer">Source code</a>
          <a
            className={LINK}
            aria-label="Public record on stellar.expert, opens in a new tab"
            href={`https://stellar.expert/explorer/testnet/contract/${CONFIG.showup.live}`}
            target="_blank"
            rel="noreferrer"
          >
            Public record
          </a>
        </nav>
      </div>
    </footer>
  );
}
