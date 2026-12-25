"use client";

import { Send } from "lucide-react";
import { useEffect, useState } from "react";
import { sendUsdc } from "@/lib/client/usdc";
import { CONFIG } from "@/lib/config";
import { checkAmount, formatDollars } from "@/lib/money";
import { checkDestination, shortAddress } from "@/lib/usdc";
import { CopyAddress } from "./AddUsdc";
import { Proof } from "./Proof";
import { QrCode } from "./QrCode";
import { Button, CARD, Failure, Field, Fold, Notice } from "./ui";
import { useAction } from "./useAction";
import { UsdcOnStellar } from "./Usdc";

/** USDC sent to one of these never comes back. */
const TRAPS = [CONFIG.usdc.issuer, CONFIG.usdc.contract, ...Object.values(CONFIG.showup)];

/** The passkey account's USDC, and the way out of it. */
export function AccountCard({ address, balance }: { address: string; balance: bigint | undefined }) {
  const action = useAction();
  const [sending, setSending] = useState(false);
  // "Send it to your wallet" on an event leads here to do just that.
  useEffect(() => void Promise.resolve().then(() => location.hash === "#your-account" && setSending(true)), []);
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState<string>();
  const [errors, setErrors] = useState<{ to?: string; amount?: string }>({});
  const [hash, setHash] = useState<string>();
  const shown = amount ?? (balance ? formatDollars(balance) : "");
  const where = checkDestination(to, address, TRAPS);

  async function send(form: HTMLFormElement) {
    if (balance === undefined || action.busy) return;
    const much = checkAmount(shown, balance);
    setErrors({ to: "problem" in where ? where.problem : undefined, amount: "problem" in much ? much.problem : undefined });
    if (!("address" in where) || !("units" in much)) {
      form.querySelector<HTMLElement>(`[name="${"address" in where ? "amount" : "to"}"]`)?.focus();
      return;
    }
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
    <section id="your-account" tabIndex={-1} aria-labelledby="your-account-title" className={`${CARD} scroll-mt-4 flex flex-col gap-4`}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div>
          <h2 id="your-account-title" className="text-sm font-normal tracking-normal text-soft">Your ShowUp account</h2>
          <p className="text-section font-bold tracking-tight tabular-nums">
            <span className="sr-only">Balance: </span>{balance === undefined ? "…" : formatDollars(balance)}
          </p>
          <p className="flex flex-wrap items-center gap-x-4">
            <span className="font-mono text-sm text-soft">{shortAddress(address)}</span>
            <Proof address={address} />
          </p>
          <UsdcOnStellar />
        </div>
        <div className="flex flex-wrap gap-2">
          <CopyAddress address={address} />
          {!!balance && (
            <Button look="soft" size="medium" icon={Send} aria-expanded={sending} onClick={() => setSending(!sending)}>Send</Button>
          )}
        </div>
      </div>
      {balance === 0n && <p className="text-soft">Nothing to send yet.</p>}
      {!!balance && sending && (
        <form className="grid gap-4 border-t border-line pt-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" onSubmit={(e) => { e.preventDefault(); void send(e.currentTarget); }}>
          {/* The passkey prompt doesn’t show where it goes, so this is the place to check. */}
          <Field label="Send to" error={errors.to} hint={"address" in where && `Goes to ${shortAddress(where.address)}. Compare both ends with your wallet.`}>
            {(control) => <input {...control} name="to" value={to} onChange={(e) => setTo(e.target.value)} placeholder="G… or C…" autoComplete="off" spellCheck={false} />}
          </Field>
          <Field label="Amount in USDC" error={errors.amount}>
            {(control) => <input {...control} name="amount" value={shown} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" autoComplete="off" />}
          </Field>
          <Button type="submit" look="soft" size="medium" className="justify-self-start" busy={action.busy}>
            {action.busy ? "Sending" : "Send to my wallet"}
          </Button>
        </form>
      )}
      <div role="status" className="empty:sr-only">
        {action.busy && <Notice>Confirm with your device’s screen lock.</Notice>}
        {action.state === "done" && hash && (
          <Notice tone="good">
            Sent. It’s in your wallet in a few seconds. <Proof address={address} hash={hash} />
          </Notice>
        )}
        {action.state === "failed" && <Failure>{action.message}</Failure>}
      </div>
      <div className="border-t border-line pt-2">
        <Fold title="Full address and its code">
          <p className="font-mono text-sm [overflow-wrap:anywhere]">{address}</p>
          <div className="mt-3 w-36">
            <QrCode text={address} label="Code with your ShowUp address" />
          </div>
        </Fold>
      </div>
    </section>
  );
}
