/** A failure with a code of our own, or one from the fee service. */
export class ActionError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const UNSURE = new Set(["UNSURE", "WAIT_TIMEOUT"]);

/** True when the request may still go through, so nobody should send it again yet. */
export function isUnsure(error: unknown): boolean {
  return error instanceof ActionError && UNSURE.has(error.code);
}

const FEES_DOWN = "Our fee service isn't available right now. Nothing was charged. Try again soon.";
const FAILED = "That didn't go through, and nothing was charged. Try again.";

const BY_CODE: Record<string, string> = {
  FEE_SERVICE_UNAVAILABLE: FEES_DOWN,
  FEE_LIMIT_EXCEEDED: FEES_DOWN,
  POOL_CAPACITY: FEES_DOWN,
  UNAUTHORIZED: FEES_DOWN,
  RATE_LIMITED: "A lot of people are using this connection. Wait a minute, then try again.",
  NOT_ENOUGH_USDC: "Your ShowUp account doesn't have enough USDC for this.",
  NO_TRUSTLINE: "That address needs a USDC trustline first.",
  SIGN_IN_UNAVAILABLE:
    "Signing in on a new device isn't working right now. Your saved ticket still works at the door.",
  NO_ACCOUNT:
    "We couldn't find an account for this passkey. Try again, or save a spot to finish making your account.",
  NO_PASSKEYS: "This browser can't use passkeys. Open this page in Safari or Chrome.",
  NOT_SIGNED_IN: "You've been signed out. Sign in and try again.",
};

/** True when no call will be paid for right now, so trying another is pointless. */
export function nobodyPays(error: unknown): boolean {
  return error instanceof ActionError && (error.code === "RATE_LIMITED" || BY_CODE[error.code] === FEES_DOWN);
}

/** Numbers come from the ShowUp contract's `Error`. */
const BY_CONTRACT: Record<string, string> = {
  1: "We can't find this event.",
  2: "Those times don't work. Start within 60 days, and end after the start.",
  3: "An event can have 1 to 200 spots.",
  4: "The deposit must be between $1 and $20.",
  5: "Choose who receives deposits from people who don't come.",
  6: "The name, place or time zone is missing or too long.",
  7: "You already have a spot at this event.",
  8: "The last spot was just taken. Nothing was charged.",
  9: "This event has already started, so spots can't be saved anymore.",
  10: "The organizer cancelled this event.",
  11: "This ticket has no deposit waiting. It was already checked in or given up.",
  12: "It's too late to give up this spot. Show up to get your deposit back.",
  13: "Check-in isn't open. It runs from 2 hours before the start until deposits are closed.",
  14: "This event is over, so it can't be cancelled anymore.",
  15: "Deposits for this event can't be returned this way right now.",
  16: "This event can't be closed yet.",
  17: "This event is already closed.",
};

/** Browsers report a closed prompt and one they never showed alike, so this has to fit both. */
export const NO_PROMPT =
  "The passkey prompt closed, so nothing happened. If you never saw one, open this page in Safari or Chrome.";

/** What to tell the person. Never shows internal details. */
export function messageFor(error: unknown): {
  kind: "dismissed" | "known" | "unknown";
  text: string;
} {
  if (isDismissed(error)) return { kind: "dismissed", text: NO_PROMPT };
  if (isUnsure(error)) {
    return { kind: "unknown", text: "We couldn't confirm this yet. Check again in a minute." };
  }
  const detail = error instanceof Error ? error.message : "";
  const reason = BY_CONTRACT[/Error\(Contract, #(\d+)\)/.exec(detail)?.[1] ?? ""];
  if (reason) return { kind: "known", text: reason };
  if (detail.includes("Error(Crypto, ")) {
    return { kind: "known", text: "This door link was replaced. Ask the organizer for the new one." };
  }
  if (error instanceof ActionError) return { kind: "known", text: BY_CODE[error.code] ?? FAILED };
  // The person sees no details, so this is the only trace of what happened.
  console.error("showup:", error);
  return { kind: "unknown", text: "Something went wrong. Check your connection and try again." };
}

/** Browsers report a closed passkey prompt as NotAllowedError; the SDK wraps it. */
function isDismissed(error: unknown): boolean {
  for (let e = error; e instanceof Error; e = e.cause) {
    if (e.name === "NotAllowedError" || e.name === "AbortError") return true;
  }
  return false;
}
