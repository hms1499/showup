"use client";

import { Play } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { saveDoorKey } from "@/lib/client/door-store";
import { showup } from "@/lib/client/showup";
import { createDoorKey, type DoorKey } from "@/lib/door";
import { useAccount } from "./Account";
import { Button, Notice } from "./ui";
import { useAction } from "./useAction";

const STARTS_IN = 180;
/** Creating it takes about this long, and the three minutes should start afterwards. */
const HEAD_START = 12;

export function DemoStart() {
  const router = useRouter();
  const { me, signUp } = useAccount();
  const action = useAction();
  const door = useRef<DoorKey>(null);

  async function start() {
    const api = showup("fast");
    const key = (door.current ??= createDoorKey());
    let id: number | undefined;
    const created = await action.start(
      async () => {
        saveDoorKey(key);
        const organizer = me ?? (await signUp());
        const startsAt = Math.floor(Date.now() / 1000) + STARTS_IN + HEAD_START;
        id = (await api.create(organizer, {
          title: "Demo night",
          place: "Your browser",
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          capacity: 12,
          deposit: 50_000_000n,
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

  const busy = action.busy || action.state === "done";
  return (
    <>
      <Button className="w-full sm:w-auto" icon={Play} onClick={start} busy={busy} disabled={me === undefined}>
        {busy ? "Setting up your demo" : "Start the demo"}
      </Button>
      <div role="status" className="empty:sr-only">
        {busy && <Notice>Follow your device’s prompts. This takes about 20 seconds.</Notice>}
        {action.state === "failed" && <Notice tone="problem">{action.message}</Notice>}
      </div>
    </>
  );
}
