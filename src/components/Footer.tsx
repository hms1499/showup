import Link from "next/link";
import { CONFIG } from "@/lib/config";
import { Logo } from "./Logo";

const LINK = "inline-flex sm:whitespace-nowrap min-h-11 items-center font-semibold underline-offset-4 hover:underline";
const AWAY = <span aria-hidden className="ml-1 hidden home:inline">↗</span>;

/** White with the logo. On the home page it is ink, and ends in the name as wide as the page. */
export function Footer() {
  return (
    <footer className="border-t border-line bg-white home:border-0 home:bg-ink home:text-white home:[&_:focus-visible]:outline-white">
      <div className="page flex flex-col gap-x-16 gap-y-6 py-10 lg:flex-row lg:items-center lg:justify-between home:pt-14 home:lg:items-start">
        <div className="max-w-md">
          <div className="home:hidden"><Logo /></div>
          <p className="mt-2 text-sm text-soft home:text-white/75">
            ShowUp runs on the Stellar test network. No real money is involved, and the contracts aren’t audited.
          </p>
        </div>
        <nav aria-label="More" className="grid grid-cols-2 gap-x-6 sm:flex">
          <Link className={LINK} href="/new">Create event</Link>
          <Link className={LINK} href="/demo">Demo</Link>
          <a className={LINK} href="https://github.com/hms1499/showup" target="_blank" rel="noreferrer"><span>Source code{AWAY}</span></a>
          <a
            className={LINK}
            aria-label="Public record on stellar.expert, opens in a new tab"
            href={`https://stellar.expert/explorer/testnet/contract/${CONFIG.showup.live}`}
            target="_blank"
            rel="noreferrer"
          >
            <span>Public record{AWAY}</span>
          </a>
        </nav>
      </div>
      <div aria-hidden className="page hidden home:block">
        <div className="@container">
          {/* A picture of the name: sized by the page, so it ends at both edges. */}
          <span data-wordmark className="-ml-[0.04em] block w-max pb-[0.22em] text-[29cqw] leading-none font-bold tracking-[-0.055em]">ShowUp</span>
        </div>
      </div>
    </footer>
  );
}
