"use client";

import { createContext, type ReactNode, use, useEffect, useState } from "react";
import { forgetRecent } from "@/lib/client/recent";

// Loaded when needed, so pages that only explain things stay small.
const passkey = () => import("@/lib/client/passkey");

interface Account {
  /** Undefined until we know; null when signed out. */
  me: string | null | undefined;
  /** This device has an account, signed in or not. Making another would pay a second deposit. */
  returning: boolean;
  signIn: () => Promise<string>;
  signUp: () => Promise<string>;
  signOut: () => Promise<void>;
}

const Context = createContext<Account | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<string | null>();
  const [returning, setReturning] = useState(false);

  useEffect(() => {
    passkey()
      .then((p) => Promise.all([p.restore(), p.hasAccount()]))
      .then(([address, known]) => {
        setReturning(known);
        setMe(address);
      })
      .catch(() => setMe(null));
  }, []);

  async function enter(how: "signIn" | "signUp") {
    const address = await (await passkey())[how]();
    setMe(address);
    return address;
  }

  return (
    <Context
      value={{
        me,
        returning,
        signIn: () => enter("signIn"),
        signUp: () => enter("signUp"),
        async signOut() {
          await (await passkey()).signOut();
          forgetRecent();
          setReturning(true);
          setMe(null);
        },
      }}
    >
      {children}
    </Context>
  );
}

export function useAccount(): Account {
  const account = use(Context);
  if (!account) throw new Error("useAccount needs an AccountProvider");
  return account;
}
