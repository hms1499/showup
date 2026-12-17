"use client";

import { Download, QrCode as QrIcon, Smartphone } from "lucide-react";
import { type ReactNode, useState } from "react";
import { saveTicketImage } from "@/lib/client/ticket-image";
import type { Instance } from "@/lib/config";
import { encodeTicket, MAX_NICKNAME } from "@/lib/ticket";
import { QrCode } from "./QrCode";
import { Button, Field } from "./ui";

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
      {/* The stub runs to the card's edges and tears off along the dashes. */}
      <div className="relative -mx-5 -mt-5 flex items-center gap-4 bg-ink p-5 text-white sm:-mx-6 sm:-mt-6 sm:p-6">
        <span aria-hidden className="seat size-16 shrink-0 bg-mine text-2xl font-bold text-ink">{spot}</span>
        <div className="min-w-0">
          <h2 className="text-2xl">Spot {spot} is yours</h2>
          <p className="mt-1 truncate text-sm text-white/85">{title}</p>
          <p className="text-sm text-white/85">{when}</p>
        </div>
        <span aria-hidden className="absolute inset-x-5 bottom-0 border-b-2 border-dashed border-white/50" />
        <span aria-hidden className="absolute -bottom-2.5 -left-2.5 size-5 rounded-full bg-canvas" />
        <span aria-hidden className="absolute -right-2.5 -bottom-2.5 size-5 rounded-full bg-canvas" />
      </div>
      <div className="mx-auto w-full max-w-72" data-testid="phone-link" data-link={phoneLink}>
        {phoneLink ? (
          <QrCode text={phoneLink} label="Code that opens this ticket on your phone" />
        ) : (
          <QrCode text={code} label={`Ticket code for spot ${spot}`} />
        )}
      </div>
      {phoneLink ? (
        <>
          <p className="text-center">Scan this with your phone’s camera to open the ticket there.</p>
          <Button look="quiet" size="medium" icon={QrIcon} onClick={() => setPhoneLink("")}>Show my ticket again</Button>
        </>
      ) : (
        <div className="grid gap-2 lg:grid-cols-2">
          <Button
            look="quiet"
            size="medium"
            icon={Download}
            className="px-1! whitespace-nowrap lg:gap-1.5 lg:text-sm lg:[&>svg]:size-4"
            onClick={() =>
              saveTicketImage({ code, title, when, spot }).then(
                () => setProblem(""),
                () => setProblem("This browser couldn’t save the image. Take a screenshot instead."),
              )
            }
          >
            Save ticket image
          </Button>
          <Button look="quiet" size="medium" icon={Smartphone} className="px-1! whitespace-nowrap max-lg:hidden lg:gap-1.5 lg:text-sm lg:[&>svg]:size-4" onClick={openOnPhone}>
            Open on my phone
          </Button>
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
