/** The instant a clock in `timeZone` shows `local`, such as "2027-01-20T18:00". */
export function zonedToUnix(local: string, timeZone: string): number {
  const wanted = Date.parse(`${local}Z`);
  if (Number.isNaN(wanted)) return NaN;
  // Guess with the offset at that moment read as UTC, then correct once: the
  // guess can land on the other side of a clock change.
  const guess = wanted - offsetMs(wanted, timeZone);
  return (wanted - offsetMs(guess, timeZone)) / 1000;
}

function offsetMs(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23",
    year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric", second: "numeric",
  }).formatToParts(instant);
  const at = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return (
    Date.UTC(at("year"), at("month") - 1, at("day"), at("hour"), at("minute"), at("second")) - instant
  );
}

const HOUR = 3_600_000;

/** Six in the evening, `days` from now on the calendar of `timeZone`, as a `datetime-local` field holds it. */
export function eveningAhead(nowMs: number, timeZone: string, days: number): string {
  const later = nowMs + days * 24 * HOUR;
  return `${new Date(later + offsetMs(later, timeZone)).toISOString().slice(0, 10)}T18:00`;
}

/** "Saigon (GMT+7)" for "Asia/Saigon". The offset is the one at `at`. */
export function zoneLabel(zone: string, at: Date): string {
  if (!zone.includes("/")) return zone;
  const offset = new Intl.DateTimeFormat("en", { timeZone: zone, timeZoneName: "shortOffset" })
    .formatToParts(at).find((part) => part.type === "timeZoneName")?.value;
  return `${zone.split("/").pop()!.replaceAll("_", " ")} (${offset})`;
}

/** The zone comes from the event, so anyone could have written it. */
function inZone<T>(timeZone: string, format: (zone: string) => T): T {
  try {
    return format(timeZone);
  } catch {
    return format("UTC");
  }
}

const DAY: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" };

/** Date and time on the clocks of `timeZone`, with the zone's short name. With `until`, from one to the other. */
export function formatWhen(unix: number, timeZone: string, locale?: string, until = unix, day = DAY): string {
  return inZone(timeZone, (zone) =>
    new Intl.DateTimeFormat(locale, {
      timeZone: zone, ...day, hour: "numeric", minute: "2-digit", timeZoneName: "short",
    }).formatRange(unix * 1000, until * 1000),
  );
}

/** The same moments on the clocks of `here`, for someone who has just read them in `there`. Names the day only if that differs. */
export function formatHere(from: number, until: number, here: string, there: string, locale?: string): string {
  const dayIn = (unix: number, zone: string) => Object.values(dayOf(unix, zone, "en")).join(" ");
  const day = dayIn(from, there);
  const sameDay = dayIn(from, here) === day && dayIn(until, here) === day;
  return formatWhen(from, here, locale, until, sameDay ? {} : undefined);
}

/** Whether clocks in both zones show the same at that moment, whatever the zones are called. */
export function sameClock(unix: number, a: string, b: string): boolean {
  const clock = (zone: string) => formatWhen(unix, zone, "en").replace(/ [^ ]+$/, "");
  return clock(a) === clock(b);
}

/** The last moment for something, on the event's clocks, and on those of `here` if they differ. Money depends on it. */
export function formatDeadline(unix: number, timeZone: string, here: string, locale?: string): string {
  const there = formatWhen(unix, timeZone, locale);
  return sameClock(unix, here, timeZone) ? there : `${there} (${formatHere(unix, unix, here, timeZone, locale)} where you are)`;
}

/** A leaf from the event's calendar. */
export function dayOf(unix: number, timeZone: string, locale?: string): { month: string; day: string } {
  return inZone(timeZone, (zone) => {
    const part = (options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(locale, { timeZone: zone, ...options }).format(unix * 1000);
    return { month: part({ month: "short" }), day: part({ day: "numeric" }) };
  });
}

/** How old a door result is, once it has stopped being fresh (3 seconds). */
export function ageLabel(elapsedMs: number): string {
  if (elapsedMs < 3_000) return "";
  return elapsedMs < 60_000 ? `${Math.floor(elapsedMs / 1000)} s ago` : `${Math.floor(elapsedMs / 60_000)} min ago`;
}

/** The heading for an event's day, on the event's own clocks: "Today", "Tomorrow" or "Fri 25 Dec". The year shows once it isn't this one. */
export function dayLabel(unix: number, timeZone: string, now: number, locale?: string): string {
  return inZone(timeZone, (zone) => {
    const dateOf = (at: number) => new Intl.DateTimeFormat("sv", { timeZone: zone }).format(at * 1000);
    const date = dateOf(unix);
    const today = dateOf(now);
    if (date === today) return "Today";
    if (Date.parse(date) - Date.parse(today) === 24 * HOUR) return "Tomorrow";
    const year = date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric";
    return new Intl.DateTimeFormat(locale, { timeZone: zone, ...DAY, year }).format(unix * 1000);
  });
}

/** "December 2026" */
export function monthLabel(unix: number, timeZone: string, locale?: string): string {
  return inZone(timeZone, (zone) =>
    new Intl.DateTimeFormat(locale, { timeZone: zone, month: "long", year: "numeric" }).format(unix * 1000));
}
