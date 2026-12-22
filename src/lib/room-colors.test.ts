import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { ROOM_HEX } from "./room";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

function light(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const part = parseInt(hex.slice(i, i + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [dark, bright] = [light(a), light(b)].sort((x, y) => x - y);
  return (bright + 0.05) / (dark + 0.05);
}
const color = (name: string) => css.match(new RegExp(`--color-${name}: (#[0-9a-f]{6})`))![1];

test("text is readable", () => {
  for (const text of ["ink", "soft", "alert"]) {
    for (const behind of ["white", "canvas"]) expect(contrast(color(text), color(behind)), `${text} on ${behind}`).toBeGreaterThanOrEqual(4.5);
  }
  expect(contrast(color("soft"), color("line")), "a button that can’t be pressed").toBeGreaterThanOrEqual(4.5);
  expect(contrast(color("white"), color("ink")), "the main button").toBeGreaterThanOrEqual(4.5);
  expect(contrast(color("ink"), color("floor")), "a ticket").toBeGreaterThanOrEqual(4.5);
});

test("chairs are visible, and yours stands out", () => {
  expect(contrast(color("chair"), color("floor"))).toBeGreaterThanOrEqual(3);
  expect(contrast(color("white"), color("mine"))).toBeGreaterThanOrEqual(4.5);
  expect(contrast(color("mine"), color("floor"))).toBeGreaterThanOrEqual(2.9);
});

test("a link preview, which has no stylesheet, has the same room", () => {
  expect(ROOM_HEX).toEqual({ floor: color("floor"), stage: color("stage"), chair: color("chair") });
});
