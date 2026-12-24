import { describe, expect, it } from "vitest";
import { depositFrom, hoursLater, spotsFrom, type FormValues, validateEvent, zoneOrder } from "./event-form";

const NOW = Date.parse("2027-01-10T12:00Z") / 1000;
const limits = { min_deposit: 10_000_000n, max_deposit: 200_000_000n };
const good: FormValues = {
  title: "Soroban Night",
  place: "Kreuzberg",
  timezone: "Europe/Berlin",
  starts: "2027-01-20T18:00",
  ends: "2027-01-20T21:00",
  capacity: "30",
  deposit: "5",
  fund: "0",
};
const check = (changes: Partial<FormValues>) => validateEvent({ ...good, ...changes }, NOW, limits);
const errorsOf = (changes: Partial<FormValues>) => {
  const result = check(changes);
  if ("input" in result) throw new Error("was accepted");
  return result.errors;
};

describe("validateEvent", () => {
  it("turns the form into what the contract takes", () => {
    expect(check({ title: "  Soroban Night " })).toEqual({
      input: {
        title: "Soroban Night", place: "Kreuzberg", timezone: "Europe/Berlin",
        starts_at: BigInt(Date.parse("2027-01-20T17:00Z") / 1000),
        ends_at: BigInt(Date.parse("2027-01-20T20:00Z") / 1000),
        capacity: 30, deposit: 50_000_000n, fund: 0,
      },
    });
  });

  it("counts bytes, as the contract does", () => {
    expect(check({ title: "🎉".repeat(20) })).toHaveProperty("input.title", "🎉".repeat(20));
    expect(errorsOf({ title: "🎉".repeat(21) }).title).toMatch(/too long/);
    expect(errorsOf({ place: "é".repeat(61) }).place).toMatch(/too long/);
  });

  it("keeps markup as it was typed", () => {
    expect(check({ title: "<b>hi</b>" })).toHaveProperty("input.title", "<b>hi</b>");
  });

  it.each([
    ["title", { title: "  " }],
    ["place", { place: "" }],
    ["timezone", { timezone: "Mars/Olympus" }],
    ["starts", { starts: "" }],
    ["starts", { starts: "2027-01-10T12:00" }],
    ["starts", { starts: "2027-03-12T18:00", ends: "2027-03-12T21:00" }],
    ["ends", { ends: "" }],
    ["ends", { ends: "2027-01-20T18:00" }],
    ["ends", { ends: "2027-01-28T18:00" }],
    ["capacity", { capacity: "0" }],
    ["capacity", { capacity: "201" }],
    ["capacity", { capacity: "2.5" }],
    ["deposit", { deposit: "0.50" }],
    ["deposit", { deposit: "21" }],
    ["deposit", { deposit: "five" }],
  ] as [keyof FormValues, Partial<FormValues>][])("puts the error on %s for %o", (field, changes) => {
    expect(Object.keys(errorsOf(changes))).toEqual([field]);
  });
});

describe("spotsFrom", () => {
  it.each([["70", "70"], ["1", "1"], ["200", "200"]])("takes %s from a link", (value, spots) => {
    expect(spotsFrom(value)).toBe(spots);
  });
  it.each(["0", "201", "999", "abc", "7.5", "-5", "", " ", null])("falls back to 30 for %j", (value) => {
    expect(spotsFrom(value)).toBe("30");
  });
});

describe("depositFrom", () => {
  it.each(["1", "10", "20"])("takes %s from a link", (value) => {
    expect(depositFrom(value)).toBe(value);
  });
  it.each(["0", "21", "2.5", "-5", "05", "abc", "", null])("falls back to 5 for %j", (value) => {
    expect(depositFrom(value)).toBe("5");
  });
});

describe("zoneOrder", () => {
  const common = [
    "UTC", "America/New_York", "America/Los_Angeles", "Europe/London",
    "Europe/Berlin", "Asia/Singapore", "Asia/Tokyo", "Australia/Sydney",
  ];
  const all = ["Africa/Cairo", "America/Los_Angeles", "America/New_York", "Asia/Saigon", "Asia/Singapore", "Asia/Tokyo",
    "Australia/Sydney", "Europe/Berlin", "Europe/London", "UTC"];
  it("puts the zone here first, then the common ones, then the rest", () => {
    expect(zoneOrder("Asia/Saigon", all)).toEqual(["Asia/Saigon", ...common, "Africa/Cairo"]);
  });
  it("lists a common zone once when it is the one here", () => {
    expect(zoneOrder("Europe/Berlin", all)).toEqual(["Europe/Berlin", ...common.filter((z) => z !== "Europe/Berlin"), "Africa/Cairo", "Asia/Saigon"]);
  });
});

describe("hoursLater", () => {
  it("adds three hours, past midnight too", () => {
    expect(hoursLater("2027-01-20T18:00")).toBe("2027-01-20T21:00");
    expect(hoursLater("2027-12-31T23:59")).toBe("2028-01-01T02:59");
  });
  it("leaves a year still being typed alone", () => {
    expect(hoursLater("20277-01-20T18:00")).toBe("20277-01-20T18:00");
  });
});
