"use client";

import { ChevronDown, Download, QrCode as QrIcon, Smartphone } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { saveTicketImage } from "@/lib/client/ticket-image";
import type { Instance } from "@/lib/config";
import { encodeTicket, MAX_NICKNAME } from "@/lib/ticket";
import { QrCode } from "./QrCode";
import { Chair } from "./Room";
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
  // Decided once: tied to the name, the field would close under someone clearing it.
  const [nameOpen] = useState(nickname !== "");
  const [phoneLink, setPhoneLink] = useState("");
  const [problem, setProblem] = useState("");
  const shown = useRef<HTMLDivElement>(null);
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

  /** The button that was pressed goes away, so the keyboard moves to the code above it. */
  function show(link: string) {
    setPhoneLink(link);
    shown.current?.focus({ preventScroll: true });
  }

  async function openOnPhone() {
    const { accountRecord } = await import("@/lib/client/passkey");
    const account = await accountRecord().catch(() => null);
    const params = new URLSearchParams({ ticket: code, ...(account && { account }) });
    show(`${location.origin}/e/${instance}/${id}#${params}`);
  }

  return (
    <div className="flex flex-col gap-4">
      {/* The stub runs to the card's edges and tears off along the dashes. */}
      <div className="relative -mx-4 -mt-3.5 flex flex-wrap items-center gap-3 bg-floor p-4 pb-5 sm:-mx-6 sm:-mt-6 sm:px-5">
        <Chair state="marked" number={spot} className="size-20 shrink-0 sm:size-26" />
        <div className="min-w-0 flex-1 basis-40">
          <h2 className="text-xl sm:text-2xl">Spot {spot} is yours</h2>
          <p className="mt-1 truncate text-sm">{title}</p>
          <p className="text-sm">{when}</p>
        </div>
        <span aria-hidden className="absolute inset-x-5 bottom-0 border-b-2 border-dashed border-chair/40" />
        <span aria-hidden className="absolute -bottom-2.5 -left-2.5 size-5 rounded-full bg-canvas" />
        <span aria-hidden className="absolute -right-2.5 -bottom-2.5 size-5 rounded-full bg-canvas" />
      </div>
      <details className="group" open={nameOpen}>
        <summary className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 font-semibold text-chair underline-offset-4 hover:underline">
          Add your name to this ticket
          <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
        </summary>
        <div className="pb-2">
          <Field label="Name on your ticket (optional)" hint="Only the person scanning it sees this. It isn’t stored online.">
            {(control) => (
              <input {...control} value={nickname} maxLength={MAX_NICKNAME} autoComplete="nickname" onChange={(e) => rename(e.target.value)} />
            )}
          </Field>
        </div>
      </details>
      <div ref={shown} tabIndex={-1} className="mx-auto w-full max-w-72 [@media(max-height:700px)]:max-w-64" data-testid="phone-link" data-link={phoneLink}>
        {phoneLink ? (
          <QrCode text={phoneLink} label="Code that opens this ticket on your phone" />
        ) : (
          <QrCode text={code} label={`Ticket code for spot ${spot}`} />
        )}
      </div>
      {phoneLink ? (
        <>
          <p className="text-center">Scan this with your phone’s camera to open the ticket there.</p>
          <Button look="quiet" size="medium" icon={QrIcon} onClick={() => show("")}>Show my ticket again</Button>
        </>
      ) : (
        <div className="grid gap-2 lg:grid-cols-2">
          <Button
            look="quiet"
            size="medium"
            icon={Download}
            className="px-1! lg:gap-1.5 lg:whitespace-nowrap lg:text-sm lg:[&>svg]:size-4"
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
      <p role="status" className="text-sm font-semibold text-alert empty:sr-only">{problem}</p>
      {children}
    </div>
  );
}
