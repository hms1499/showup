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

/** One event as an .ics file. The event page's link goes in DESCRIPTION; a place that is a link goes in URL. */
export function toIcs({ title, place, startsAt, endsAt, url }: {
  title: string; place: string; startsAt: number; endsAt: number; url: string;
}): string {
  const link = linkTo(place);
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
    `DESCRIPTION:${text(url)}`,
    link ? `URL:${link}` : `LOCATION:${text(place)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.flatMap(fold).map((line) => `${line}\r\n`).join("");
}

export function icsFileName(title: string): string {
  return `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "event"}.ics`;
}
