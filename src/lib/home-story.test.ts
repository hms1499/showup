import { expect, test } from "vitest";
import { moneyIn, SCENES, seatIn, SPOTS } from "./home-story";

const count = (scene: (typeof SCENES)[number], ...states: string[]) =>
  Array.from({ length: SPOTS }, (_, i) => seatIn(scene, i + 1)).filter((state) => states.includes(state)).length;

test("the amounts under the room follow the story", () => {
  expect(moneyIn("link")).toEqual({ held: 0, back: 0, fund: 0, you: 0 });
  expect(moneyIn("ticket")).toEqual({ held: 105, back: 0, fund: 0, you: 0 });
  expect(moneyIn("door")).toEqual({ held: 10, back: 95, fund: 0, you: 0 });
  expect(moneyIn("after")).toEqual({ held: 0, back: 95, fund: 10, you: 0 });
});

test("the chairs say the same as the amounts", () => {
  expect(count("link", "free")).toBe(25);
  expect(count("ticket", "taken", "marked") * 5).toBe(moneyIn("ticket").held);
  expect(count("door", "here", "arrived") * 5).toBe(moneyIn("door").back);
  expect(count("door", "taken") * 5).toBe(moneyIn("door").held);
  expect(count("after", "taken") * 5).toBe(moneyIn("after").fund);
});

test("your chair is spot 19, the one the story names", () => {
  expect(seatIn("ticket", 19)).toBe("marked");
  expect(seatIn("door", 19)).toBe("arrived");
});
