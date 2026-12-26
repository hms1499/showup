import { describe, expect, it } from "vitest";
import { icsFileName, toIcs } from "./calendar";

const base = { title: "Rust meetup", place: "Hall 2", startsAt: 1799694000, endsAt: 1799701200, url: "https://goshowup.vercel.app/e/a/1" };

describe("toIcs", () => {
  it("writes one event in UTC", () => {
    const ics = toIcs(base);
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("DTSTART:20270111T190000Z");
    expect(ics).toContain("DTEND:20270111T210000Z");
    expect(ics).toContain("END:VCALENDAR");
  });
  it("escapes commas and semicolons", () => {
    expect(toIcs({ ...base, title: "Test, night; one" })).toContain("SUMMARY:Test\\, night\\; one");
  });
  it("puts a link place in URL and not LOCATION, the page link in DESCRIPTION", () => {
    const ics = toIcs({ ...base, place: "https://meet.example/x" });
    expect(ics).toContain("URL:https://meet.example/x");
    expect(ics).not.toContain("LOCATION:");
    expect(ics).toContain(`DESCRIPTION:${base.url}`);
  });
  it("puts a plain place in LOCATION", () => {
    const ics = toIcs(base);
    expect(ics).toContain("LOCATION:Hall 2");
    expect(ics).not.toContain("\r\nURL:");
  });
  it("ends every line with CRLF and folds long lines", () => {
    const ics = toIcs({ ...base, title: "x".repeat(200) });
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(ics.endsWith("\r\n")).toBe(true);
    for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});

describe("toIcs for someone with a spot", () => {
  const HOUR = 3_600;
  const ticket = { giveUpBy: base.startsAt - 24 * HOUR, deadline: "Sun, Jan 10, 8:00 PM GMT+1" };
  const at = (hoursBefore: number) => toIcs({ ...base, ticket, now: base.startsAt - hoursBefore * HOUR }).replace(/\r\n /g, "");

  it("says until when the spot can be given up, and reminds before that first", () => {
    const ics = at(72);
    expect(ics).toContain(
      `DESCRIPTION:Can’t come? Give up your spot by Sun\\, Jan 10\\, 8:00 PM GMT+1 to get your deposit back.\\nYour ticket: ${base.url}`,
    );
    // Outlook keeps only the first alarm, and this is the one that saves money.
    expect(ics.match(/TRIGGER:.*/g)).toEqual(["TRIGGER:-PT26H", "TRIGGER:-PT2H"]);
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(2);
    expect(ics.match(/END:VALARM/g)).toHaveLength(2);
  });
  it("leaves out what has passed", () => {
    expect(at(25).match(/TRIGGER:.*/g)).toEqual(["TRIGGER:-PT2H"]);
    expect(at(25)).toContain("Give up your spot by");
    expect(at(23)).not.toContain("Give up your spot by");
    expect(at(23)).toContain(`DESCRIPTION:Your ticket: ${base.url}`);
    expect(at(1)).not.toContain("VALARM");
  });
  it("reminds nobody who has no spot", () => {
    expect(toIcs({ ...base, now: base.startsAt - 72 * HOUR })).not.toContain("VALARM");
  });
});

describe("icsFileName", () => {
  it("makes a plain name", () => {
    expect(icsFileName("Rust meetup!")).toBe("rust-meetup.ics");
    expect(icsFileName("!!!")).toBe("event.ics");
  });
});
