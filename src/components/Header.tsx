"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { messageFor } from "@/lib/errors";
import { useAccount } from "./Account";
import { useFollow } from "./focus";
import { Logo } from "./Logo";
import { Button, Notice } from "./ui";

const ITEM =
  "inline-flex min-h-11 items-center gap-2 rounded-control px-4 font-semibold whitespace-nowrap transition-colors hover:bg-ink/6";

export function Header() {
  const { me, signIn, signOut } = useAccount();
  const [problem, setProblem] = useState("");
  // Signing in brings "Your events"; signing out brings "Sign in" back.
  const followIn = useFollow("your-events", me);
  const followOut = useFollow("sign-in", me);
  const attempt = (follow: typeof followIn, action: () => Promise<unknown>) => {
    setProblem("");
    void follow(() => action().then(() => true, (error) => (setProblem(messageFor(error).text), false)));
  };
  return (
    <header className="page relative z-10">
      <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-4">
        <Link href="/" className="inline-flex min-h-11 items-center">
          <Logo />
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
          <Link href="/new" className={`${ITEM} max-sm:hidden`}>
            Create event
          </Link>
          {me && <Link id="your-events" href="/events" className={ITEM}>Your events</Link>}
          {me === null && (
            <Button id="sign-in" look="soft" size="medium" className="ml-1" onClick={() => attempt(followIn, signIn)}>
              Sign in
            </Button>
          )}
          {me && (
            // A phone keeps only the icon, so the header stays one row beside "Your events".
            <button type="button" className={ITEM} onClick={() => attempt(followOut, signOut)}>
              <LogOut aria-hidden className="size-5" />
              <span className="max-sm:sr-only">Sign out</span>
            </button>
          )}
        </nav>
      </div>
      {/* Right under the button that was pressed. */}
      <div role="status" className="ml-auto w-fit max-w-md pb-3 empty:sr-only">
        {problem && <Notice tone="problem">{problem}</Notice>}
      </div>
    </header>
  );
}
