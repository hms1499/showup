import { describe, expect, it } from "vitest";
import { formatDollars, parseDollars } from "./money";

describe("formatDollars", () => {
  it.each([
    [50_000_000n, "$5"],
    [55_000_000n, "$5.50"],
    [0n, "$0"],
    [1_230_000_000n, "$123"],
    [50_000_001n, "$5.0000001"],
    [51_250_000n, "$5.125"],
  ])("shows %s as %s", (units, text) => expect(formatDollars(units)).toBe(text));
});

describe("parseDollars", () => {
  it.each([
    ["5", 50_000_000n],
    [" 5.50 ", 55_000_000n],
    ["$12", 120_000_000n],
    ["1.1234567", 11_234_567n],
  ])("reads %s", (text, units) => expect(parseDollars(text)).toBe(units));

  it.each(["", "abc", "-1", "1.12345678", "1e3", ".", "1,5"])("refuses %j", (text) =>
    expect(parseDollars(text)).toBeNull(),
  );
});
