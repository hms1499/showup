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

/** The zone comes from the event, so anyone could have written it. */
function inZone<T>(timeZone: string, format: (zone: string) => T): T {
  try {
    return format(timeZone);
  } catch {
    return format("UTC");
  }
}

/** Date and time on the clocks of `timeZone`, with the zone's short name. With `until`, from one to the other. */
export function formatWhen(unix: number, timeZone: string, locale?: string, until = unix): string {
  return inZone(timeZone, (zone) =>
    new Intl.DateTimeFormat(locale, {
      timeZone: zone, weekday: "short", day: "numeric", month: "short",
      hour: "numeric", minute: "2-digit", timeZoneName: "short",
    }).formatRange(unix * 1000, until * 1000),
  );
}

/** A leaf from the event's calendar. */
export function dayOf(unix: number, timeZone: string, locale?: string): { month: string; day: string } {
  return inZone(timeZone, (zone) => {
    const part = (options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(locale, { timeZone: zone, ...options }).format(unix * 1000);
    return { month: part({ month: "short" }), day: part({ day: "numeric" }) };
  });
}
