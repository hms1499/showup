"use client";

import { Check, LoaderCircle } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import type { PendingCheckIns } from "@/lib/client/door-pending";
import type { DoorItem } from "@/lib/client/door-queue";
import type { Guest } from "@/lib/client/showup";
import { decodeTicket } from "@/lib/ticket";
import { Chair } from "./Room";
import { Button, Field } from "./ui";

export function GuestList({
  guests, items, names, money, closed, pending, onTicket,
}: {
  guests: Guest[];
  items: readonly DoorItem[];
  /** Labels known before anyone is scanned. */
  names: ReadonlyMap<string, string>;
  money: string;
  closed: boolean;
  pending: PendingCheckIns;
  onTicket: (text: string) => void;
}) {
  const [search, setSearch] = useState("");
  const wanted = search.trim();
  const pasted = wanted.includes(":");
  const shown = pasted || !wanted ? guests : guests.filter((guest) => String(guest.spot).startsWith(wanted));
  const list = useRef<HTMLUListElement>(null);
  const itemOf = new Map(items.map((item) => [item.address, item]));

  function submit(event: FormEvent) {
    event.preventDefault();
    const exact = guests.find((guest) => String(guest.spot) === wanted);
    if (pasted || decodeTicket(wanted)) {
      onTicket(wanted);
      setSearch("");
    } else if (exact?.status === "Reserved" && !closed) {
      // Typing only finds the guest. The check-in is the button's, so a typo can't admit the wrong person.
      // A guest already waiting gets the row, never Undo, so a second Enter can't take the check-in back.
      const row = list.current?.querySelector<HTMLElement>(`[data-spot="${exact.spot}"]`);
      (row?.querySelector<HTMLElement>("[data-check-in]") ?? row)?.focus();
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={submit} className="flex items-end gap-2">
        <div className="flex-1">
          <Field label="Find a spot number, or paste a ticket">
            {(control) => (
              <input {...control} value={search} autoComplete="off" onChange={(e) => setSearch(e.target.value)} />
            )}
          </Field>
        </div>
        <Button type="submit" look="dark" size="medium" className="min-h-12" disabled={!wanted || closed}>{pasted || decodeTicket(wanted) ? "Check in" : "Find"}</Button>
      </form>
      {guests.length === 0 && <p className="py-6 text-center text-soft">Nobody has saved a spot yet. Guests appear here as soon as they do.</p>}
      {guests.length > 0 && shown.length === 0 && <p className="py-6 text-center text-soft">No guest has spot {wanted}.</p>}
      <ul ref={list} aria-label="Guests" className="divide-y divide-line">
        {shown.map((guest) => {
          const item = itemOf.get(guest.address);
          return (
            <Row
              key={guest.spot}
              {...{ guest, item, money, closed, pending }}
              name={item?.name || names.get(guest.address)}
            />
          );
        })}
      </ul>
    </div>
  );
}

function Row({
  guest, item, name, money, closed, pending,
}: {
  guest: Guest;
  item?: DoorItem;
  name?: string;
  money: string;
  closed: boolean;
  pending: PendingCheckIns;
}) {
  const waiting = useSyncExternalStore(pending.subscribe, () => pending.has(guest.address), () => false);
  const returned = guest.status !== "Reserved" || item?.state === "returned";
  const row = useRef<HTMLLIElement>(null);
  const was = useRef(false);
  useEffect(() => {
    // The wait ended under a focused Undo (it is gone now), so the keyboard stays with the guest.
    if (was.current && !waiting && document.activeElement === document.body) row.current?.focus({ preventScroll: true });
    was.current = waiting;
  }, [waiting]);
  return (
    <li ref={row} data-spot={guest.spot} tabIndex={-1} className="flex min-h-16 items-center gap-3 py-2">
      <Chair
        state={returned || item?.state === "returning" ? "here" : "taken"}
        number={guest.spot}
        className="size-13 shrink-0 rounded-control bg-floor"
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-semibold">{name || `Spot ${guest.spot}`}</span>
        {name && <span className="text-sm text-soft">Spot {guest.spot}</span>}
      </span>
      {returned ? (
        <span className="inline-flex items-center gap-1.5 font-semibold text-chair">
          <Check aria-hidden className="size-5" />
          {money} returned
        </span>
      ) : item?.state === "returning" ? (
        <span className="inline-flex items-center gap-1.5 text-soft">
          <LoaderCircle aria-hidden className="size-5 animate-spin" />
          Returning {money}
        </span>
      ) : waiting ? (
        <>
          <span className="font-semibold">Checking in spot {guest.spot}</span>
          <Button
            look="quiet"
            size="medium"
            onClick={(event) => {
              const row = event.currentTarget.closest("li");
              flushSync(() => pending.undo(guest.address));
              // Undo makes way for the check-in button, so the keyboard follows.
              row?.querySelector("button")?.focus({ preventScroll: true });
            }}
          >
            Undo
          </Button>
        </>
      ) : (
        <Button
          look="quiet"
          size="medium"
          aria-label={item ? `Try spot ${guest.spot} again` : `Check in spot ${guest.spot}`}
          data-check-in
          disabled={closed}
          onClick={(event) => {
            // This button makes way for the wait, so the keyboard stays with the guest.
            event.currentTarget.closest("li")?.focus({ preventScroll: true });
            pending.start({ name, ...item, ...guest });
          }}
        >
          {item ? "Try again" : "Check in"}
        </Button>
      )}
    </li>
  );
}
