"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef } from "react";
import { formatDollars } from "@/lib/money";
import { Copied, useCopy } from "./Copied";
import { QrCode } from "./QrCode";
import { Button, Field } from "./ui";
import { UsdcOnStellar } from "./Usdc";

export function CopyAddress({ address }: { address: string }) {
  const { copied, copy } = useCopy();
  return (
    <>
      <Button look="soft" size="medium" icon={copied ? Check : Copy} onClick={() => void copy(address)}>
        Copy address
      </Button>
      <span role="status" className="self-center text-sm text-soft empty:sr-only"><Copied copied={copied} text={address} /></span>
    </>
  );
}

/** Where people send USDC to: the passkey account's own address. */
function ShowUpAddress({ address }: { address: string }) {
  return (
    <div className="flex flex-col gap-3">
      <Field label="Your ShowUp address">
        {(control) => (
          <div className="flex flex-wrap items-center gap-2 *:grow">
            <input {...control} readOnly value={address} className={`${control.className} basis-40 truncate font-mono text-sm`} onFocus={(e) => e.target.select()} />
            <CopyAddress address={address} />
          </div>
        )}
      </Field>
      {/* Only another device can scan it. */}
      <div className="w-36 max-lg:hidden">
        <QrCode text={address} label="Code with your ShowUp address" />
      </div>
    </div>
  );
}

/** Shown while an account holds less than it needs. Real people fund it themselves, from their own wallet. */
export function AddUsdc({ address, needed, balance, takeFocus = false, onFocused }: {
  address: string;
  needed: bigint;
  balance: bigint | undefined;
  /** Set by the press that made this appear: the button it replaces went quiet, so the keyboard comes here. */
  takeFocus?: boolean;
  /** Clears `takeFocus`, so a later appearance, after a slow balance read say, leaves the keyboard alone. */
  onFocused?: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!takeFocus) return;
    const active = document.activeElement;
    // Someone who has moved on in the meantime isn't pulled back.
    if (active === document.body || (active as HTMLButtonElement | null)?.disabled) heading.current?.focus();
    onFocused?.();
  }, [takeFocus, onFocused]);
  return (
    <div className="flex flex-col gap-3 rounded-control bg-canvas p-4 ring-1 ring-line">
      <h2 ref={heading} tabIndex={-1} className="text-card">Add USDC to your ShowUp account</h2>
      {/* Read out as USDC arrives. */}
      <p role="status">This needs {formatDollars(needed)}. Your account has {formatDollars(balance ?? 0n)}.</p>
      <UsdcOnStellar />
      <ol className="flex list-decimal flex-col gap-4 pl-5">
        <li>
          Get testnet USDC from{" "}
          <a className="font-semibold text-ink underline underline-offset-4" href="https://faucet.circle.com" target="_blank" rel="noreferrer">
            Circle’s faucet
          </a>{" "}
          into your Stellar wallet, such as Varial (formerly Freighter). Choose Stellar Testnet. The faucet can’t send to a ShowUp address directly.
        </li>
        <li>
          Send the USDC from your wallet to this address.
          <div className="mt-2"><ShowUpAddress address={address} /></div>
        </li>
      </ol>
      <p className="text-sm text-soft">Waiting for USDC. The button below turns on by itself.</p>
    </div>
  );
}
