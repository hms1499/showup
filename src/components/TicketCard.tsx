"use client";

import { type ReactNode, useState } from "react";
import { saveTicketImage } from "@/lib/client/ticket-image";
import type { Instance } from "@/lib/config";
import { encodeTicket, MAX_NICKNAME } from "@/lib/ticket";
import { QrCode } from "./QrCode";
import { Button, Field, TEXT_ACTION } from "./ui";

const NICKNAME = "showup:nickname";

function savedNickname(): string {
  try {
    return localStorage.getItem(NICKNAME) ?? "";
  } catch {
    return "";
  }
}

export function TicketCard({
  instance, id, attendee, spot, title, when, nickname: carried, children,
}: {
  instance: Instance;
  id: number;
  attendee: string;
  spot: number;
  title: string;
  when: string;
  nickname: string | undefined;
  children: ReactNode;
}) {
  const [nickname, setNickname] = useState(() => carried ?? savedNickname());
  const [phoneLink, setPhoneLink] = useState("");
  const [problem, setProblem] = useState("");
  const code = encodeTicket({ instance, eventId: id, attendee, nickname: nickname.trim() });

  function rename(name: string) {
    setNickname(name);
    setPhoneLink("");
    try {
      localStorage.setItem(NICKNAME, name);
    } catch {
      // Storage can be blocked. The name still shows on this ticket.
    }
  }

  async function openOnPhone() {
    const { accountRecord } = await import("@/lib/client/passkey");
    const account = await accountRecord().catch(() => null);
    const params = new URLSearchParams({ ticket: code, ...(account && { account }) });
    setPhoneLink(`${location.origin}/e/${instance}/${id}#${params}`);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <span aria-hidden className="seat size-20 shrink-0 bg-mine text-2xl font-extrabold">{spot}</span>
        <h2 className="text-xl">Spot {spot}<br />is yours</h2>
      </div>
      <div className="overflow-hidden rounded-control ring-2 ring-ink" data-testid="phone-link" data-link={phoneLink}>
        {phoneLink ? (
          <QrCode text={phoneLink} label="Code that opens this ticket on your phone" />
        ) : (
          <QrCode text={code} label={`Ticket code for spot ${spot}`} />
        )}
      </div>
      {phoneLink ? (
        <>
          <p>Scan this with your phone’s camera to open the ticket there.</p>
          <Button look="quiet" onClick={() => setPhoneLink("")}>Show my ticket again</Button>
        </>
      ) : (
        <div className="flex flex-wrap gap-x-5">
          <button
            type="button"
            className={TEXT_ACTION}
            onClick={() =>
              saveTicketImage({ code, title, when, spot }).then(
                () => setProblem(""),
                () => setProblem("This browser couldn’t save the image. Take a screenshot instead."),
              )
            }
          >
            Save ticket image
          </button>
          <button type="button" className={`${TEXT_ACTION} hidden lg:inline-flex`} onClick={openOnPhone}>
            Open on my phone
          </button>
        </div>
      )}
      <p role="status" className="text-sm font-semibold text-alert empty:hidden">{problem}</p>
      {children}
      <Field label="Name on your ticket (optional)" hint="Only the person scanning it sees this. It isn’t stored online.">
        {(control) => (
          <input {...control} value={nickname} maxLength={MAX_NICKNAME} autoComplete="nickname" onChange={(e) => rename(e.target.value)} />
        )}
      </Field>
    </div>
  );
}
