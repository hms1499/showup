"use client";

import { Fingerprint, Play } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { saveDoorKey } from "@/lib/client/door-store";
import { showup } from "@/lib/client/showup";
import { createDoorKey, type DoorKey } from "@/lib/door";
import { useAccount } from "./Account";
import { AccountChoice } from "./AccountChoice";
import { AddUsdc } from "./AddUsdc";
import { NoPasskeys, usePasskeys } from "./NoPasskeys";
import { Button, Failure, Notice } from "./ui";
import { useAction } from "./useAction";
import { useBalance } from "./useBalance";

const STARTS_IN = 180;
/** Creating it takes about this long, and the three minutes should start afterwards. */
const HEAD_START = 12;
/** The demo event's deposit. The person brings it before the clock starts. */
const DEPOSIT = 50_000_000n;

export function DemoStart() {
  const router = useRouter();
  const { me, returning, signUp, signIn } = useAccount();
  const action = useAction();
  const joining = useAction();
  const balance = useBalance(me);
  const funded = balance !== undefined && balance >= DEPOSIT;
  const door = useRef<DoorKey>(null);
  const passkeys = usePasskeys();

  async function start() {
    const api = showup("fast");
    const key = (door.current ??= createDoorKey());
    let id: number | undefined;
    const created = await action.start(
      async () => {
        saveDoorKey(key);
        if (!me) throw new Error("Not signed in");
        const organizer = me;
        const startsAt = Math.floor(Date.now() / 1000) + STARTS_IN + HEAD_START;
        id = (await api.create(organizer, {
          title: "Demo night",
          place: "Your browser",
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          capacity: 12,
          deposit: DEPOSIT,
          fund: 0,
          starts_at: BigInt(startsAt),
          ends_at: BigInt(startsAt + 30),
        }, key.publicKey)).eventId;
      },
      async () => (id = await api.findByDoorKey(key.publicKey)) !== undefined,
    );
    if (!created) return;
    door.current = null; // Next keeps this page, and the next demo needs its own key.
    router.push(`/e/fast/${id}`);
  }

  if (!passkeys) return <NoPasskeys what="run the demo" />;
  if (me === null) {
    const [enter, other] = returning ? [signIn, signUp] : [signUp, signIn];
    const join = (how: () => Promise<string>) => void joining.start(how, async () => false);
    return (
      <>
        <Button className="w-full sm:w-auto" icon={Fingerprint} onClick={() => join(enter)} busy={joining.busy}>
          {joining.busy ? "Setting up" : returning ? "Sign in" : "Create an account"}
        </Button>
        {!joining.busy && <AccountChoice returning={returning} busy={joining.busy} onOther={() => join(other)} />}
        <div role="status" className="empty:sr-only">
          {joining.busy && <Notice>Follow your device’s prompt. This takes about 10 seconds.</Notice>}
          {joining.state === "failed" && <Failure>{joining.message}</Failure>}
        </div>
      </>
    );
  }

  const busy = action.busy || action.state === "done";
  return (
    <>
      {me && balance !== undefined && !funded && <AddUsdc address={me} needed={DEPOSIT} balance={balance} takeFocus={joining.state === "done"} onFocused={joining.reset} />}
      <Button className="w-full sm:w-auto" icon={Play} onClick={start} busy={busy} disabled={!funded}>
        {busy ? "Setting up your demo" : "Start the demo"}
      </Button>
      <div role="status" className="empty:sr-only">
        {busy && <Notice>Follow your device’s prompt. This takes about 10 seconds.</Notice>}
        {action.state === "failed" && <Failure>{action.message}</Failure>}
      </div>
    </>
  );
}
