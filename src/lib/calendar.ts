import { linkTo } from "./event-view";

const text = (s: string) => s.replace(/[\\;,]/g, "\\$&").replace(/\r\n|\r|\n/g, "\\n");
const stamp = (unix: number) => new Date(unix * 1000).toISOString().replace(/[-:]|\.\d{3}/g, "");
const enc = new TextEncoder();

/** Lines over 75 octets continue on the next line after one space, never inside a character. */
function fold(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) {
      out.push(out.length ? ` ${cur}` : cur);
      cur = "";
    }
    cur += ch;
  }
  out.push(out.length ? ` ${cur}` : cur);
  return out;
}

/** For someone with a spot: until when they can give it up, as a time and in words. */
export interface CalendarTicket { giveUpBy: number; deadline: string }

const HOUR = 3_600;
/** `hours` before the start. Calendars differ: Outlook keeps only an entry's first alarm, some keep none. */
const alarm = (hours: number, says: string) =>
  ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${text(says)}`, `TRIGGER:-PT${hours}H`, "END:VALARM"];

/** One event as an .ics file. The event page's link goes in DESCRIPTION; a place that is a link goes in URL. */
export function toIcs({ title, place, startsAt, endsAt, url, ticket, now = Date.now() / 1000 }: {
  title: string; place: string; startsAt: number; endsAt: number; url: string; ticket?: CalendarTicket; now?: number;
}): string {
  const link = linkTo(place);
  const giveUp = ticket && now <= ticket.giveUpBy && `Can’t come? Give up your spot by ${ticket.deadline} to get your deposit back.`;
  const about = ticket ? [giveUp, `Your ticket: ${url}`].filter(Boolean).join("\n") : url;
  const lastChance = ticket && Math.round((startsAt - ticket.giveUpBy) / HOUR) + 2;
  const ahead = (hours: number) => now < startsAt - hours * HOUR;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ShowUp//Event//EN",
    "BEGIN:VEVENT",
    `UID:${text(url)}@showup`,
    `DTSTAMP:${stamp(Date.now() / 1000)}`,
    `DTSTART:${stamp(startsAt)}`,
    `DTEND:${stamp(endsAt)}`,
    `SUMMARY:${text(title)}`,
    `DESCRIPTION:${text(about)}`,
    link ? `URL:${link}` : `LOCATION:${text(place)}`,
    ...(giveUp && lastChance && ahead(lastChance) ? alarm(lastChance, giveUp) : []),
    ...(ticket && ahead(2) ? alarm(2, "Check-in is open. Show your ticket at the door to get your deposit back.") : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.flatMap(fold).map((line) => `${line}\r\n`).join("");
}

export function icsFileName(title: string): string {
  return `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "event"}.ics`;
}
