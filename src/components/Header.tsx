"use client";

import Link from "next/link";
import { messageFor } from "@/lib/errors";
import { useState } from "react";
import { useAccount } from "./Account";
import { TEXT_ACTION } from "./ui";

export function Header() {
  const { me, signIn, signOut } = useAccount();
  const [problem, setProblem] = useState("");
  const attempt = (action: () => Promise<unknown>) => {
    setProblem("");
    action().catch((error) => setProblem(messageFor(error).text));
  };
  return (
    <header className="mx-auto w-full max-w-6xl px-5 pt-3 lg:pt-5">
      <div className="flex items-center justify-between">
        <Link href="/" className="inline-flex min-h-11 items-center text-lg font-extrabold tracking-tight lg:text-xl">
          ShowUp
        </Link>
        {me === null && (
          <button type="button" className={TEXT_ACTION} onClick={() => attempt(signIn)}>
            Sign in
          </button>
        )}
        {me && (
          <button type="button" className={TEXT_ACTION} onClick={() => attempt(signOut)}>
            Sign out
          </button>
        )}
      </div>
      <p role="status" className="text-sm font-semibold text-alert empty:hidden">
        {problem}
      </p>
    </header>
  );
}
