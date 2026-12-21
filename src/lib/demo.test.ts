import { describe, expect, it } from "vitest";
import { type DemoFacts, demoSteps, finishedSummary, formatLeft } from "./demo";

const START = 1_000;
const facts = (changes: Partial<DemoFacts> = {}): DemoFacts => ({
  now: START - 170, startsAt: START, cutoffAt: START - 30, closesAt: START + 90,
  pretend: 0, mine: undefined, arrived: 0, finished: false, ...changes,
});
const current = (changes: Partial<DemoFacts>) => demoSteps(facts(changes)).find((s) => s.state === "now")?.id;

describe("demoSteps", () => {
  it("leads one person through both roles", () => {
    expect(current({})).toBe("guests");
    expect(current({ pretend: 2 })).toBe("save");
    expect(current({ pretend: 2, mine: "Reserved" })).toBe("give-up");
    expect(current({ pretend: 2, mine: "GaveUp" })).toBe("check-in");
    expect(current({ pretend: 2, mine: "GaveUp", arrived: 1 })).toBe("close");
    expect(current({ pretend: 2, mine: "GaveUp", arrived: 1, finished: true })).toBeUndefined();
  });

  it("moves on when time for a step runs out", () => {
    const missed = demoSteps(facts({ now: START - 20, pretend: 2, mine: "Reserved" }));
    expect(missed.map((s) => s.state)).toEqual(["done", "done", "missed", "now", "later"]);
    expect(current({ now: START + 1 })).toBe("close");
    expect(current({ now: START + 1, pretend: 2 })).toBe("check-in");
  });

  it("has a deadline for each step, and a start for the last", () => {
    expect(demoSteps(facts()).map((s) => s.until)).toEqual([START, START, START - 30, START + 90, undefined]);
    expect(demoSteps(facts()).at(-1)?.from).toBe(START + 90);
  });
});

describe("formatLeft", () => {
  it.each([[134, "2:14"], [60, "1:00"], [9, "0:09"], [0, "0:00"], [-4, "0:00"]])("%i s is %s", (s, text) =>
    expect(formatLeft(s)).toBe(text),
  );
});

describe("finishedSummary", () => {
  it("counts who came and who didn't, and leaves out spots given up", () => {
    expect(finishedSummary(["CheckedIn", "CheckedIn", "CheckedIn", "CheckedIn", "Reserved", "GaveUp"])).toBe("5 guests: 4 came, 1 didn’t");
    expect(finishedSummary(["CheckedIn"])).toBe("1 guest: 1 came, 0 didn’t");
    expect(finishedSummary([])).toBe("Nobody had a spot");
  });
});
