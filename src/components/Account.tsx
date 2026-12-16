"use client";

import { createContext, type ReactNode, use, useEffect, useState } from "react";

// Loaded when needed, so pages that only explain things stay small.
const passkey = () => import("@/lib/client/passkey");

interface Account {
  /** Undefined until we know; null when signed out. */
  me: string | null | undefined;
  signIn: () => Promise<string>;
  signUp: () => Promise<string>;
  signOut: () => Promise<void>;
}

const Context = createContext<Account | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<string | null>();

  useEffect(() => {
    passkey()
      .then((p) => p.restore())
      .then(setMe, () => setMe(null));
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
        signIn: () => enter("signIn"),
        signUp: () => enter("signUp"),
        async signOut() {
          await (await passkey()).signOut();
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
