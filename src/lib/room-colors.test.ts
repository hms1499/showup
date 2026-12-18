import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { ROOM_COLORS, ROOM_HEX } from "./room";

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
const token = (block: string, name: string) => block.match(new RegExp(`--${name}: (#[0-9a-f]{6})`))![1];

describe.each(ROOM_COLORS)("the %s room", (color) => {
  const block = css.slice(css.indexOf(`[data-room="${color}"]`)).split("}")[0];
  const room = (name: string) => token(block, `room-${name}`);

  test("keeps text readable", () => {
    for (const text of [room("soft"), room("chair"), token(css, "color-ink"), token(css, "color-alert")]) {
      for (const behind of [room("tint"), "#ffffff"]) expect(contrast(text, behind)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast("#ffffff", room("chair"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(room("soft"), room("line")), "a button that can’t be pressed").toBeGreaterThanOrEqual(4.5);
    expect(contrast(token(css, "color-ink"), room("floor"))).toBeGreaterThanOrEqual(4.5);
  });

  test("keeps chairs and form borders visible", () => {
    expect(contrast(room("chair"), room("floor"))).toBeGreaterThanOrEqual(3);
    expect(contrast(token(css, "color-edge"), room("tint"))).toBeGreaterThanOrEqual(3);
  });

  test("has the same colors in a link preview, which has no stylesheet", () => {
    expect(ROOM_HEX[color]).toEqual({ floor: room("floor"), stage: room("stage"), chair: room("chair") });
  });

  test("makes your chair stand out", () => {
    expect(contrast("#ffffff", token(css, "color-mine"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token(css, "color-mine"), room("floor"))).toBeGreaterThanOrEqual(2.9);
  });
});
