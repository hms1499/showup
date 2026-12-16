"use client";

import { type FormEvent, useState } from "react";
import type { DoorGuest, DoorItem } from "@/lib/client/door-queue";
import type { Guest } from "@/lib/client/showup";
import { decodeTicket } from "@/lib/ticket";
import { Button, Field } from "./ui";

export function GuestList({
  guests, items, names, money, closed, onCheckIn, onTicket,
}: {
  guests: Guest[];
  items: readonly DoorItem[];
  /** Labels known before anyone is scanned. */
  names: ReadonlyMap<string, string>;
  money: string;
  closed: boolean;
  onCheckIn: (guest: DoorGuest) => void;
  onTicket: (text: string) => void;
}) {
  const [search, setSearch] = useState("");
  const wanted = search.trim();
  const pasted = wanted.includes(":");
  const shown = pasted || !wanted ? guests : guests.filter((guest) => String(guest.spot).startsWith(wanted));
  const itemOf = new Map(items.map((item) => [item.address, item]));

  function submit(event: FormEvent) {
    event.preventDefault();
    const exact = guests.find((guest) => String(guest.spot) === wanted);
    if (pasted || decodeTicket(wanted)) onTicket(wanted);
    else if (exact?.status === "Reserved" && !closed) onCheckIn(exact);
    else return;
    setSearch("");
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
        <Button type="submit" look="dark" disabled={!wanted || closed}>Check in</Button>
      </form>
      {guests.length === 0 && <p>Nobody has saved a spot yet.</p>}
      {guests.length > 0 && shown.length === 0 && <p>No guest has spot {wanted}.</p>}
      <ul aria-label="Guests">
        {shown.map((guest) => {
          const item = itemOf.get(guest.address);
          const returned = guest.status !== "Reserved" || item?.state === "returned";
          return (
            <li key={guest.spot} className="flex min-h-16 items-center gap-4 border-b-2 border-pale py-2">
              <span className={`seat size-11 shrink-0 text-white ${returned || item?.state === "returning" ? "bg-here" : "bg-taken"}`}>
                {guest.spot}
              </span>
              <span className="min-w-0 flex-1 truncate">{item?.name ?? names.get(guest.address)}</span>
              {returned ? (
                <span className="font-semibold text-here">{money} returned</span>
              ) : item?.state === "returning" ? (
                <span>Returning {money}</span>
              ) : (
                <Button
                  look="dark"
                  small
                  aria-label={item ? `Try spot ${guest.spot} again` : `Check in spot ${guest.spot}`}
                  disabled={closed}
                  onClick={() => onCheckIn({ name: names.get(guest.address), ...item, ...guest })}
                >
                  {item ? "Try again" : "Check in"}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
