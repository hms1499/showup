import { CONFIG } from "@/lib/config";
import { Logo } from "./Logo";
import { StellarMark } from "./Usdc";

const LINK = "inline-flex size-11 items-center justify-center rounded-control text-soft transition-colors duration-150 hover:text-ink home:text-white/75 home:hover:text-white";

/** GitHub's own mark. Lucide has no brands. */
function GitHubMark({ className }: { className: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={`shrink-0 ${className}`}>
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

const LINKS = [
  ["Source code on GitHub, opens in a new tab", "https://github.com/hms1499/showup", GitHubMark],
  ["Public record on stellar.expert, opens in a new tab", `https://stellar.expert/explorer/testnet/contract/${CONFIG.showup.live}`, StellarMark],
] as const;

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
        {/* The marks end at the page's edge, and their press areas run past it. */}
        <nav aria-label="More" className="-mx-2.5 flex gap-1">
          {LINKS.map(([name, href, Mark]) => (
            <a key={href} className={LINK} aria-label={name} title={name} href={href} target="_blank" rel="noreferrer">
              <Mark className="size-6 fill-current" />
            </a>
          ))}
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
