"use client";

import { LogIn, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { messageFor } from "@/lib/errors";
import { useAccount } from "./Account";
import { useFollow } from "./focus";
import { Logo } from "./Logo";

const ITEM =
  "inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold whitespace-nowrap transition-colors hover:bg-chair/8";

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
  // A phone has no room for it beside the event's own actions.
  const pathname = usePathname();
  const onEvent = /^\/(e|door)\//.test(pathname);
  return (
    <header className="page relative z-10">
      <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-4">
        <Link href="/" className="inline-flex min-h-11 items-center">
          <Logo />
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
          {[["/demo", "Demo", onEvent ? "max-sm:hidden" : "max-[23.4rem]:hidden"], ["/new", "Create event", "max-sm:hidden"]].map(([href, name, room]) => (
            <Link
              key={href}
              href={href}
              className={`${ITEM} ${room}`}
            >
              {name}
            </Link>
          ))}
          {me && <Link id="your-events" href="/events" className={ITEM}>Your events</Link>}
          {me === null && (
            <button id="sign-in" type="button" className={ITEM} onClick={() => attempt(followIn, signIn)}>
              <LogIn aria-hidden className="size-5" />
              Sign in
            </button>
          )}
          {me && (
            <button type="button" className={ITEM} onClick={() => attempt(followOut, signOut)}>
              <LogOut aria-hidden className="size-5" />
              Sign out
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
