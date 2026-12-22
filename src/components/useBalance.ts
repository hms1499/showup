"use client";

import { useEffect, useState } from "react";
import { balance } from "@/lib/client/usdc";

/** The account's USDC, read again every few seconds while the page is in view. */
export function useBalance(address: string | null | undefined): bigint | undefined {
  const [read, setRead] = useState<{ address: string; units: bigint }>();

  useEffect(() => {
    if (!address) return;
    // An answer for an account this page has moved on from must not show up here.
    let current = true;
    const look = () =>
      void balance(address).then((units) => current && setRead({ address, units }), () => {});
    const visible = () => document.visibilityState === "visible" && look();
    look();
    const timer = setInterval(visible, 5_000);
    document.addEventListener("visibilitychange", visible);
    return () => {
      current = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [address]);

  return address && read?.address === address ? read.units : undefined;
}
