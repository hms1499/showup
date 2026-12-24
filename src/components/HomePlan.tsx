"use client";

import { useState } from "react";
import { Room } from "./Room";
import { Enter } from "./Enter";
import { ButtonLink, CHOICE, CHOICE_BAR } from "./ui";
import { useCount } from "./useCount";

const SPOTS = [12, 30, 60, 100];
const DEPOSITS = [1, 5, 10, 20];

/** Why a deposit, and the reader's own event: how many spots, at how much. */
export function HomePlan() {
  const [spots, setSpots] = useState(30);
  const [deposit, setDeposit] = useState(5);
  const { held } = useCount({ held: spots * deposit });
  return (
    <Enter className="grid items-center gap-x-16 gap-y-10 md:grid-cols-2">
      <div>
        <h2 className="text-page">People sign up for free events, then don’t come.</h2>
        <p className="mt-5 max-w-prose">
          You still order the food and put out the chairs. With a deposit, each guest has a reason to come, or to give the spot up in time for someone else.
        </p>
        <div className="mt-8 flex flex-col gap-5">
          <Choice label="Spots" options={SPOTS} value={spots} onChange={setSpots} />
          <Choice label="Deposit" prefix="$" options={DEPOSITS} value={deposit} onChange={setDeposit} />
        </div>
        <ButtonLink look="soft" href={`/new?spots=${spots}&deposit=${deposit}`} className="mt-7">Create an event with {spots} spots at ${deposit}</ButtonLink>
      </div>
      <div>
        <div className="overflow-hidden rounded-card bg-floor">
          <div className="mx-auto max-w-104 chairs-appear">
            <Room title="Open mic" capacity={spots} stateOf={() => "taken"} label={`A full room with ${spots} spots`} />
          </div>
          <p className="bg-stage px-5 py-4 text-center lg:px-6">
            <span aria-hidden className="block text-card font-bold tracking-tight tabular-nums">${held} held when the room is full</span>
            {/* Read out once, without the counting. */}
            <span aria-live="polite" className="sr-only">${spots * deposit} held when the room is full. </span>
            None of it by you.
          </p>
        </div>
      </div>
    </Enter>
  );
}

function Choice({ label, prefix = "", options, value, onChange }: {
  label: string; prefix?: string; options: number[]; value: number; onChange: (value: number) => void;
}) {
  return (
    <div role="group" aria-label={label}>
      <p aria-hidden className="mb-1.5 font-semibold">{label}</p>
      <div className={CHOICE_BAR}>
        {options.map((option) => (
          <button key={option} type="button" aria-pressed={option === value} onClick={() => onChange(option)} className={`${CHOICE} tabular-nums`}>
            {prefix}{option}
          </button>
        ))}
      </div>
    </div>
  );
}
