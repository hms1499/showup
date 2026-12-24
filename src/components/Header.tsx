"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { messageFor } from "@/lib/errors";
import { useAccount } from "./Account";
import { AccountDialog } from "./AccountEntry";
import { useFollow } from "./focus";
import { Logo } from "./Logo";
import { Button, Failure } from "./ui";

const ITEM =
  "inline-flex min-h-11 items-center gap-2 rounded-control px-4 font-semibold whitespace-nowrap transition-[background-color,scale] duration-150 active:scale-98 hover:bg-ink/6";

export function Header() {
  const { me, signOut } = useAccount();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [problem, setProblem] = useState("");
  // Signing in brings "Your events"; signing out brings "Sign in" back.
  const followIn = useFollow("your-events", me);
  const followOut = useFollow("sign-in", me);
  const leave = () => {
    setProblem("");
    void followOut(() => signOut().then(() => true, (error) => (setProblem(messageFor(error).text), false)));
  };
  return (
    // It stays in view on the home page, unless the window is so low that it would cover the text.
    <header className="relative z-10 home:bg-white home:[@media(min-height:480px)]:sticky home:[@media(min-height:480px)]:top-0">
      <div className="page flex min-h-16 flex-wrap items-center justify-between gap-x-4">
        <Link href="/" className="inline-flex min-h-11 items-center">
          <Logo />
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
          <Link href="/new" className={`${ITEM} max-sm:hidden`}>
            Create event
          </Link>
          {me && <Link id="your-events" href="/events" className={ITEM}>Your events</Link>}
          {me === null && (
            <Button id="sign-in" look="soft" size="medium" className="ml-1" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
              Sign in
            </Button>
          )}
          {me && (
            // A phone keeps only the icon, so the header stays one row beside "Your events".
            <button type="button" className={ITEM} onClick={leave}>
              <LogOut aria-hidden className="size-5" />
              <span className="max-sm:sr-only">Sign out</span>
            </button>
          )}
        </nav>
      </div>
      {/* Right under the button that was pressed. */}
      <div className="page">
        <div role="status" className="ml-auto w-fit max-w-md pb-3 empty:sr-only">
          {problem && <Failure>{problem}</Failure>}
        </div>
      </div>
      {me === null && (
        <AccountDialog
          dialog={dialog}
          follow={followIn}
          // The home page has nothing for a new account. Anywhere else they were in the middle of something.
          onDone={(way) => way === "create" && location.pathname === "/" && router.push("/events")}
        />
      )}
    </header>
  );
}
