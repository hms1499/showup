"use client";

import { Fingerprint, X } from "lucide-react";
import { type RefObject, useState } from "react";
import { NO_PROMPT } from "@/lib/errors";
import { useAccount } from "./Account";
import type { useFollow } from "./focus";
import { NoPasskeys, usePasskeys } from "./NoPasskeys";
import { Button, CARD, Failure, Notice } from "./ui";
import { useAction } from "./useAction";

type Way = "create" | "sign in";
type Props = { follow: ReturnType<typeof useFollow>; onDone?: (way: Way) => void };

/** Both ways in. A browser won't say whether someone has a passkey, so they choose. */
export function AccountEntry({ follow, onDone }: Props) {
  const { returning, signUp, signIn } = useAccount();
  const action = useAction();
  const passkeys = usePasskeys();
  const [way, setWay] = useState<Way>();
  if (!passkeys) return <NoPasskeys what="open a ShowUp account" />;

  async function enter(way: Way) {
    setWay(way);
    // Until the account exists no money can move, so there is nothing to look up after a lost answer.
    if (await follow(() => action.start(way === "create" ? signUp : signIn, async () => false))) onDone?.(way);
  }
  const button = (own: Way, main: boolean) => (
    <Button
      key={own}
      look={main ? "main" : "soft"}
      icon={main ? Fingerprint : undefined}
      className="w-full"
      busy={action.busy && way === own}
      disabled={action.busy}
      onClick={() => void enter(own)}
    >
      {own === "create" ? "Create an account" : "Sign in"}
    </Button>
  );
  return (
    <div className="flex w-full flex-col gap-3 text-left">
      {returning ? [button("sign in", true), button("create", false)] : [button("create", true), button("sign in", false)]}
      <div role="status" className="empty:sr-only">
        {action.busy && <Notice>Follow your device’s prompt.{way === "create" && " This takes about 10 seconds."}</Notice>}
        {action.state === "failed" && (way === "sign in" && action.message === NO_PROMPT ? (
          <Notice>
            No passkey was used. If yours is on your phone, sign in again and choose to use a phone. If you’re new here,
            create an account.
          </Notice>
        ) : (
          <Failure>{action.message}</Failure>
        ))}
      </div>
      <p className="text-sm text-soft">Used ShowUp before? Sign in. A new account starts empty.</p>
    </div>
  );
}

/** The same, over whatever page someone is on. */
export function AccountDialog({ dialog, ...entry }: Props & { dialog: RefObject<HTMLDialogElement | null> }) {
  return (
    <dialog
      ref={dialog}
      aria-labelledby="account-dialog-title"
      className={`${CARD} m-auto w-[min(25rem,calc(100%-2.5rem))] text-ink transition-[opacity,translate] duration-200 ease-out starting:open:translate-y-2 starting:open:opacity-0 backdrop:bg-ink/50 backdrop:transition-opacity backdrop:duration-200 starting:open:backdrop:opacity-0`}
      // Only the backdrop is the dialog itself: everything inside fills it.
      onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
    >
      <div className="flex flex-col gap-4">
        <div className="pr-10">
          <h2 id="account-dialog-title" className="text-card">Your ShowUp account</h2>
          <p className="mt-2 text-soft">There’s no password. Your device’s screen lock is your account.</p>
        </div>
        <AccountEntry {...entry} />
        {/* Last, so the keyboard starts at the choice. */}
        <button
          type="button"
          aria-label="Close"
          className="absolute top-3 right-3 grid size-11 place-items-center rounded-control hover:bg-ink/6"
          onClick={() => dialog.current?.close()}
        >
          <X aria-hidden className="size-5" />
        </button>
      </div>
    </dialog>
  );
}
