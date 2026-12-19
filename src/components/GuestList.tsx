"use client";

import { Check, LoaderCircle } from "lucide-react";
import { type FormEvent, useState } from "react";
import type { DoorGuest, DoorItem } from "@/lib/client/door-queue";
import type { Guest } from "@/lib/client/showup";
import { decodeTicket } from "@/lib/ticket";
import { Chair } from "./Room";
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
        <Button type="submit" look="dark" size="medium" className="min-h-12" disabled={!wanted || closed}>Check in</Button>
      </form>
      {guests.length === 0 && <p className="py-6 text-center text-soft">Nobody has saved a spot yet. Guests appear here as soon as they do.</p>}
      {guests.length > 0 && shown.length === 0 && <p className="py-6 text-center text-soft">No guest has spot {wanted}.</p>}
      <ul aria-label="Guests" className="divide-y divide-line">
        {shown.map((guest) => {
          const item = itemOf.get(guest.address);
          const name = item?.name || names.get(guest.address);
          const returned = guest.status !== "Reserved" || item?.state === "returned";
          return (
            <li key={guest.spot} tabIndex={-1} className="flex min-h-16 items-center gap-3 py-2">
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
              ) : (
                <Button
                  look="quiet"
                  size="medium"
                  aria-label={item ? `Try spot ${guest.spot} again` : `Check in spot ${guest.spot}`}
                  disabled={closed}
                  onClick={(event) => {
                    // This button makes way for the result, so the keyboard stays with the guest.
                    event.currentTarget.closest("li")?.focus({ preventScroll: true });
                    onCheckIn({ name: names.get(guest.address), ...item, ...guest });
                  }}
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
