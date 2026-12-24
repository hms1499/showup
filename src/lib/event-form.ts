import type { Config, EventInput } from "@/bindings/showup/types";
import { formatDollars, parseDollars } from "./money";
import { zonedToUnix } from "./time";

/** Exactly what the person typed or picked. */
export interface FormValues {
  title: string;
  place: string;
  timezone: string;
  starts: string;
  ends: string;
  capacity: string;
  deposit: string;
  fund: string;
}
export type FormErrors = Partial<Record<keyof FormValues, string>>;
type Limits = Pick<Config, "min_deposit" | "max_deposit">;

const DAY = 86_400;
const bytes = (text: string) => new TextEncoder().encode(text).length;

const MOST_SPOTS = 200;
const spotsIn = (text: string) => {
  const spots = /^\d{1,3}$/.test(text.trim()) ? Number(text) : 0;
  return spots <= MOST_SPOTS ? spots : 0;
};

/** The number of spots a link asks for, as in `/new?spots=70`. Anyone can write one. */
export function spotsFrom(value: string | null): string {
  return String(spotsIn(value ?? "") || 30);
}

/** The deposit a link asks for, in whole dollars from 1 to 20: `/new?deposit=10`. */
export function depositFrom(value: string | null): string {
  return /^([1-9]|1\d|20)$/.test(value ?? "") ? value! : "5";
}

/** Three hours after a `datetime-local` value, past midnight if need be. */
export function hoursLater(starts: string): string {
  const at = Date.parse(`${starts}Z`);
  // A year still being typed can be out of range.
  return Number.isNaN(at) ? starts : new Date(at + 3 * 3_600_000).toISOString().slice(0, 16);
}

const COMMON_ZONES = [
  "UTC", "America/New_York", "America/Los_Angeles", "Europe/London",
  "Europe/Berlin", "Asia/Singapore", "Asia/Tokyo", "Australia/Sydney",
];

/** The zone of this browser first, then the ones most people pick, then every other. */
export function zoneOrder(here: string, all: string[]): string[] {
  return [...new Set([here, ...COMMON_ZONES, ...all])];
}

/** The same rules as the contract's `check_input`, with an error for each field. */
export function validateEvent(
  values: FormValues,
  now: number,
  limits: Limits,
): { input: EventInput } | { errors: FormErrors } {
  const errors: FormErrors = {};
  const title = values.title.trim();
  const place = values.place.trim();

  if (!title) errors.title = "Give the event a name.";
  else if (bytes(title) > 80) errors.title = "This name is too long. Emoji and accents count extra.";
  if (!place) errors.place = "Say where it is, or that it’s online.";
  else if (bytes(place) > 120) errors.place = "This place is too long. Emoji and accents count extra.";

  let starts = NaN;
  let ends = NaN;
  try {
    starts = zonedToUnix(values.starts, values.timezone);
    ends = zonedToUnix(values.ends, values.timezone);
    if (Number.isNaN(starts)) errors.starts = "Choose when it starts.";
    else if (starts <= now) errors.starts = "Choose a start in the future.";
    else if (starts > now + 60 * DAY) errors.starts = "Choose a start within the next 60 days.";
    if (Number.isNaN(ends)) errors.ends = "Choose when it ends.";
    // Judged against the start, so only once that makes sense.
    else if (!errors.starts && ends <= starts) errors.ends = "The end must come after the start.";
    else if (!errors.starts && ends > starts + 7 * DAY) errors.ends = "An event can last up to 7 days.";
  } catch {
    errors.timezone = "Choose a time zone from the list.";
  }

  const capacity = spotsIn(values.capacity);
  if (!capacity) errors.capacity = "Choose 1 to 200 spots.";

  const deposit = parseDollars(values.deposit);
  if (deposit === null || deposit < limits.min_deposit || deposit > limits.max_deposit) {
    const range = [limits.min_deposit, limits.max_deposit].map(formatDollars);
    errors.deposit = `Choose a deposit from ${range[0]} to ${range[1]}.`;
  }

  if (Object.keys(errors).length > 0 || deposit === null) return { errors };
  return {
    input: {
      title, place, capacity, deposit,
      timezone: values.timezone,
      starts_at: BigInt(starts),
      ends_at: BigInt(ends),
      fund: Number(values.fund),
    },
  };
}
