import { afterEach, describe, expect, it } from "vitest";
import { dayLabel, dayOf, monthLabel, eveningAhead, formatDeadline, formatHere, formatWhen, zonedToUnix, zoneLabel, ageLabel } from "./time";

const utc = (iso: string) => Date.parse(iso) / 1000;
const machineZone = process.env.TZ;
afterEach(() => {
  if (machineZone === undefined) delete process.env.TZ;
  else process.env.TZ = machineZone;
});

describe("zonedToUnix", () => {
  it.each([
    ["Berlin in winter", "2027-01-20T18:00", "Europe/Berlin", "2027-01-20T17:00Z"],
    ["Berlin in summer", "2027-07-20T18:00", "Europe/Berlin", "2027-07-20T16:00Z"],
    ["New York the evening before clocks go forward", "2027-03-13T18:00", "America/New_York", "2027-03-13T23:00Z"],
    ["New York the evening after", "2027-03-14T18:00", "America/New_York", "2027-03-14T22:00Z"],
    ["New York just after clocks go forward", "2027-03-14T03:30", "America/New_York", "2027-03-14T07:30Z"],
    ["New York just after clocks go back", "2027-11-07T02:30", "America/New_York", "2027-11-07T07:30Z"],
    ["Kolkata, half an hour off", "2027-01-20T18:00", "Asia/Kolkata", "2027-01-20T12:30Z"],
    ["midnight", "2027-01-20T00:00", "Asia/Ho_Chi_Minh", "2027-01-19T17:00Z"],
  ])("%s", (_, local, zone, expected) => {
    expect(zonedToUnix(local, zone)).toBe(utc(expected));
  });

  it.each(["America/Los_Angeles", "Pacific/Auckland"])("ignores the machine's zone, %s", (zone) => {
    process.env.TZ = zone;
    expect(zonedToUnix("2027-01-20T18:00", "Europe/Berlin")).toBe(utc("2027-01-20T17:00Z"));
  });

  it("gives NaN for an empty field", () => {
    expect(zonedToUnix("", "Europe/Berlin")).toBeNaN();
  });
});

describe("formatWhen", () => {
  it("shows the place's own clock and names the zone", () => {
    const text = formatWhen(utc("2027-01-20T17:00Z"), "Europe/Berlin", "en-GB");
    expect(text).toContain("20 Jan");
    expect(text).toContain("18:00");
    expect(text).toMatch(/CET|GMT\+1/);
  });

  it("gives a range when there is an end", () => {
    const text = formatWhen(utc("2027-01-20T17:00Z"), "Europe/Berlin", "en-GB", utc("2027-01-20T20:30Z"));
    expect(text).toMatch(/18:00\s*–\s*21:30/);
    expect(text.match(/20 Jan/g)).toHaveLength(1);
  });

  it("falls back to UTC for a zone this browser doesn't know", () => {
    expect(formatWhen(utc("2027-01-20T17:00Z"), "Mars/Olympus", "en-GB")).toContain("UTC");
  });
});

describe("dayOf", () => {
  const late = utc("2027-01-20T23:30Z");
  it("reads the calendar of the event's zone", () => {
    expect(dayOf(late, "Europe/London", "en")).toEqual({ month: "Jan", day: "20" });
    expect(dayOf(late, "Asia/Ho_Chi_Minh", "en")).toEqual({ month: "Jan", day: "21" });
  });
  it("falls back to UTC for a zone that doesn't exist", () => {
    expect(dayOf(late, "Mars/Olympus", "en")).toEqual({ month: "Jan", day: "20" });
  });
});

it("names the day on your own clock only when it differs", () => {
  const from = Date.parse("2026-12-19T18:00Z") / 1000;
  const here = (zone: string, hours = 2) => formatHere(from, from + hours * 3600, zone, "UTC", "en-GB").replace(/\s/g, " ");
  expect(here("Europe/Berlin")).toBe("19:00–21:00 CET");
  expect(here("Asia/Tokyo")).toMatch(/^Sun,? 20 Dec, 03:00–05:00 GMT\+9$/);
  expect(here("Europe/Berlin", 7)).toMatch(/19 Dec.* 20 Dec/);
});

it("words how old a door result is, silent while it is fresh", () => {
  expect(ageLabel(2999)).toBe("");
  expect(ageLabel(12_000)).toBe("12 s ago");
  expect(ageLabel(120_000)).toBe("2 min ago");
});

describe("eveningAhead", () => {
  it("is six in the evening, whatever the time is now", () => {
    expect(eveningAhead(Date.UTC(2026, 11, 21, 2, 20), "UTC", 7)).toBe("2026-12-28T18:00");
    expect(eveningAhead(Date.UTC(2026, 11, 21, 23, 5), "UTC", 7)).toBe("2026-12-28T18:00");
  });
  it("counts days on the calendar of the zone", () => {
    // Already the 22nd in Ho Chi Minh City.
    expect(eveningAhead(Date.UTC(2026, 11, 21, 23, 5), "Asia/Ho_Chi_Minh", 7)).toBe("2026-12-29T18:00");
  });
});

it("adds your own clock to a deadline only when it differs", () => {
  const by = (here: string) => formatDeadline(utc("2026-12-19T18:00Z"), "UTC", here, "en-GB").replace(/\s/g, " ");
  expect(by("UTC")).toMatch(/^Sat,? 19 Dec, 18:00 UTC$/);
  // Another name for the same clock.
  expect(by("Africa/Abidjan")).toMatch(/^Sat,? 19 Dec, 18:00 UTC$/);
  expect(by("Europe/Berlin")).toMatch(/^Sat,? 19 Dec, 18:00 UTC \(19:00 CET where you are\)$/);
  expect(by("Asia/Tokyo")).toMatch(/ UTC \(Sun,? 20 Dec, 03:00 GMT\+9 where you are\)$/);
});

describe("zoneLabel", () => {
  const at = new Date(Date.UTC(2026, 11, 21));
  it.each([
    ["Asia/Saigon", "Saigon (GMT+7)"],
    ["Asia/Kolkata", "Kolkata (GMT+5:30)"],
    ["America/Argentina/Buenos_Aires", "Buenos Aires (GMT-3)"],
    ["UTC", "UTC"],
  ])("names %s by its city and offset", (zone, label) => {
    expect(zoneLabel(zone, at)).toBe(label);
  });
});

describe("headings for a list of events", () => {
  const now = utc("2026-12-30T22:00:00Z");
  it.each([
    ["2026-12-30T22:30:00Z", "UTC", "Today"],
    // Already the next day in Berlin, where it is 23:00 now.
    ["2026-12-30T23:30:00Z", "Europe/Berlin", "Tomorrow"],
    ["2026-12-31T23:30:00Z", "UTC", "Tomorrow"],
    ["2026-12-25T12:00:00Z", "UTC", "Fri 25 Dec"],
    ["2027-01-02T12:00:00Z", "UTC", "Sat, 2 Jan 2027"],
  ])("%s in %s is %s", (at, zone, label) => {
    expect(dayLabel(utc(at), zone, now, "en-GB").replace(",", "")).toBe(label.replace(",", ""));
  });
  it("names the month on the event's clocks", () => {
    expect(monthLabel(utc("2026-12-31T23:30:00Z"), "Europe/Berlin", "en-GB")).toBe("January 2027");
  });
});
