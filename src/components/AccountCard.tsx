"use client";

import { Send } from "lucide-react";
import { useState } from "react";
import { sendUsdc } from "@/lib/client/usdc";
import { checkAmount, formatDollars } from "@/lib/money";
import { checkDestination } from "@/lib/usdc";
import { ShowUpAddress } from "./AddUsdc";
import { Proof } from "./Proof";
import { Button, CARD, Field, Notice } from "./ui";
import { useAction } from "./useAction";
import { useBalance } from "./useBalance";

/** The passkey account's USDC, and the way out of it. */
export function AccountCard({ address }: { address: string }) {
  const balance = useBalance(address);
  const action = useAction();
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState<string>();
  const [errors, setErrors] = useState<{ to?: string; amount?: string }>({});
  const [hash, setHash] = useState<string>();
  const shown = amount ?? (balance ? formatDollars(balance) : "");

  async function send() {
    if (balance === undefined || action.busy) return;
    const where = checkDestination(to, address);
    const much = checkAmount(shown, balance);
    setErrors({ to: "problem" in where ? where.problem : undefined, amount: "problem" in much ? much.problem : undefined });
    if (!("address" in where) || !("units" in much)) return;
    setHash(undefined);
    const sent = await action.start(
      async () => setHash((await sendUsdc(address, where.address, much.units)).hash),
      // A transfer that may have landed shows in the balance; sending again could pay twice.
      async () => false,
    );
    // After a failure the typed amount stays, or the next press would send everything.
    if (sent) setAmount(undefined);
  }

  return (
    <section id="your-account" tabIndex={-1} aria-labelledby="your-account-title" className={`${CARD} mb-8 flex flex-col gap-4`}>
      <h2 id="your-account-title" className="text-card">Your ShowUp account</h2>
      <ShowUpAddress address={address} />
      <p className="font-semibold">Balance: {balance === undefined ? "…" : formatDollars(balance)}</p>
      {balance === 0n ? (
        <p className="text-soft">Nothing to send yet.</p>
      ) : (
        <form className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <Field label="Send to" error={errors.to}>
            {(control) => <input {...control} value={to} onChange={(e) => setTo(e.target.value)} placeholder="G… or C…" autoComplete="off" spellCheck={false} />}
          </Field>
          <Field label="Amount in USDC" error={errors.amount}>
            {(control) => <input {...control} value={shown} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" autoComplete="off" />}
          </Field>
          <Button type="submit" look="soft" icon={Send} className="self-start" busy={action.busy} disabled={balance === undefined}>
            {action.busy ? "Sending" : "Send to my wallet"}
          </Button>
        </form>
      )}
      <div role="status" className="empty:sr-only">
        {action.busy && <Notice>Confirm with your device’s screen lock.</Notice>}
        {action.state === "done" && hash && (
          <Notice tone="good">
            Sent. It’s in your wallet in a few seconds. <Proof instance="live" hash={hash} />
          </Notice>
        )}
        {action.state === "failed" && <Notice tone="problem">{action.message}</Notice>}
      </div>
    </section>
  );
}
