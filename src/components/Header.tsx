"use client";

import { LogIn, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { messageFor } from "@/lib/errors";
import { useAccount } from "./Account";
import { useFollow } from "./focus";
import { Logo } from "./Logo";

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
          <Suspense fallback={<DemoLink crowded={!!me} />}>
            <DemoOnPath crowded={!!me} />
          </Suspense>
          <Link href="/new" className={`${ITEM} max-sm:hidden`}>
            Create event
          </Link>
          {me && <Link id="your-events" href="/events" className={ITEM}>Your events</Link>}
          {me === null && (
            <button id="sign-in" type="button" className={ITEM} onClick={() => attempt(followIn, signIn)}>
              <LogIn aria-hidden className="size-5" />
              Sign in
            </button>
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
      <p role="status" className="rounded-control bg-alert-tint px-4 py-3 text-sm font-semibold text-alert empty:sr-only">
        {problem}
      </p>
    </header>
  );
}

/**
 * A phone has no room for "Demo" beside an event's own actions, or beside "Your events" once signed in.
 * The path is read here so the rest of the header can be prerendered.
 */
function DemoOnPath({ crowded }: { crowded: boolean }) {
  const onEvent = /^\/(e|door)\//.test(usePathname());
  return <DemoLink crowded={crowded || onEvent} />;
}

function DemoLink({ crowded }: { crowded: boolean }) {
  return (
    <Link href="/demo" className={`${ITEM} ${crowded ? "max-sm:hidden" : "max-[23.4rem]:hidden"}`}>
      Demo
    </Link>
  );
}
