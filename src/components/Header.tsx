"use client";

import { LogIn, LogOut } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { messageFor } from "@/lib/errors";
import { useAccount } from "./Account";
import { Logo } from "./Logo";

const ITEM =
  "inline-flex min-h-11 items-center gap-2 rounded-control px-3 font-semibold whitespace-nowrap transition-colors " +
  "hover:bg-pale ink-top:hover:bg-white/10";

export function Header() {
  const { me, signIn, signOut } = useAccount();
  const [problem, setProblem] = useState("");
  const attempt = (action: () => Promise<unknown>) => {
    setProblem("");
    action().catch((error) => setProblem(messageFor(error).text));
  };
  return (
    <header className="border-b border-line bg-white ink-top:border-ink ink-top:bg-ink ink-top:text-white">
      <div className="page flex min-h-16 items-center justify-between gap-4">
        <Link href="/" className="inline-flex min-h-11 items-center">
          <Logo />
        </Link>
        <nav aria-label="Main" className="-mr-3 flex items-center gap-1">
          {[["/demo", "Demo"], ["/new", "Create event"]].map(([href, name]) => (
            <Link
              key={href}
              href={href}
              className={`${ITEM} max-sm:hidden`}
            >
              {name}
            </Link>
          ))}
          {me === null && (
            <button type="button" className={ITEM} onClick={() => attempt(signIn)}>
              <LogIn aria-hidden className="size-5" />
              Sign in
            </button>
          )}
          {me && (
            <button type="button" className={ITEM} onClick={() => attempt(signOut)}>
              <LogOut aria-hidden className="size-5" />
              Sign out
            </button>
          )}
        </nav>
      </div>
      <p role="status" className="page pb-3 text-sm font-semibold text-alert empty:hidden ink-top:text-mine">
        {problem}
      </p>
    </header>
  );
}
