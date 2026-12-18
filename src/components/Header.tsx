"use client";

import { LogIn, LogOut } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { messageFor } from "@/lib/errors";
import { useAccount } from "./Account";
import { Logo } from "./Logo";

const ITEM =
  "inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold whitespace-nowrap transition-colors hover:bg-chair/8";
const PILL = `${ITEM} bg-chair/8 hover:bg-chair/15`;

export function Header() {
  const { me, signIn, signOut } = useAccount();
  const [problem, setProblem] = useState("");
  const attempt = (action: () => Promise<unknown>) => {
    setProblem("");
    action().catch((error) => setProblem(messageFor(error).text));
  };
  return (
    <header className="relative z-10">
      <div className="flex min-h-16 items-center justify-between gap-4 px-5 lg:px-6">
        <Link href="/" className="inline-flex min-h-11 items-center">
          <Logo />
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1">
          {[["/demo", "Demo", "max-[23.4rem]:hidden"], ["/new", "Create event", "max-sm:hidden"]].map(([href, name, room]) => (
            <Link
              key={href}
              href={href}
              className={`${ITEM} ${room}`}
            >
              {name}
            </Link>
          ))}
          {me === null && (
            <button type="button" className={PILL} onClick={() => attempt(signIn)}>
              <LogIn aria-hidden className="size-5" />
              Sign in
            </button>
          )}
          {me && (
            <button type="button" className={PILL} onClick={() => attempt(signOut)}>
              <LogOut aria-hidden className="size-5" />
              Sign out
            </button>
          )}
        </nav>
      </div>
      <p role="status" className="mx-5 rounded-control bg-alert-tint px-4 py-3 text-sm font-semibold text-alert empty:hidden lg:mx-6">
        {problem}
      </p>
    </header>
  );
}
