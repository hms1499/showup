const UNIT = 10_000_000n;

/** 50_000_000n -> "$5", 55_000_000n -> "$5.50" */
export function formatDollars(units: bigint): string {
  const fraction = (units % UNIT).toString().padStart(7, "0").replace(/0+$/, "");
  return `$${units / UNIT}${fraction && `.${fraction.padEnd(2, "0")}`}`;
}

/** Null when the text isn't a plain amount with at most 7 decimals. */
export function parseDollars(text: string): bigint | null {
  const match = /^\$?(\d{1,12})(?:\.(\d{1,7}))?$/.exec(text.trim());
  if (!match) return null;
  return BigInt(match[1]) * UNIT + BigInt((match[2] ?? "").padEnd(7, "0"));
}

/** An amount to send out of an account holding `balance`. */
export function checkAmount(text: string, balance: bigint): { units: bigint } | { problem: string } {
  const units = parseDollars(text);
  if (!units) return { problem: "Enter an amount, like 5 or 2.50." };
  return units > balance ? { problem: "That’s more than your account has." } : { units };
}
