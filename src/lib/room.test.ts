import { describe, expect, test } from "vitest";
import { type Furniture, type Place, planAudience, planRoom, ROOM_COLORS, viewBoxFor } from "./room";

const TITLES = ["Soroban Night Berlin", "Pottery for beginners", "Đêm nhạc ở Quận 3", "🎉", "x", "Rust & coffee"];
const CAPACITIES = Array.from({ length: 200 }, (_, i) => i + 1);

const apart = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.y - b.y);
function closest(places: Place[]): number {
  let least = Infinity;
  places.forEach((a, i) => places.slice(i + 1).forEach((b) => (least = Math.min(least, apart(a, b) / Math.max(a.scale, b.scale)))));
  return least;
}
/** From the middle of a chair to the nearest edge of a table or stage. Negative is inside it. */
function gap(place: Place, item: Furniture): number {
  if (item.kind === "round") return Math.hypot(place.x - item.x, place.y - item.y) - item.r;
  const dx = Math.max(item.x - place.x, 0, place.x - item.x - item.width);
  const dy = Math.max(item.y - place.y, 0, place.y - item.y - item.height);
  return Math.hypot(dx, dy) || -1;
}

describe("planRoom", () => {
  test.each(TITLES)("gives every spot of %j a chair of its own", (title) => {
    for (const capacity of CAPACITIES) {
      const { places, furniture } = planRoom(title, capacity);
      expect(places, `${capacity} spots`).toHaveLength(capacity);
      expect(closest(places), `${capacity} spots, overlap`).toBeGreaterThanOrEqual(27);
      for (const place of places) {
        const reach = 17 * place.scale;
        for (const side of [place.x, place.y]) {
          expect(side - reach, `${capacity} spots, cut off`).toBeGreaterThanOrEqual(0);
          expect(side + reach, `${capacity} spots, cut off`).toBeLessThanOrEqual(400);
        }
        for (const item of furniture) expect(gap(place, item), `${capacity} spots, in the furniture`).toBeGreaterThan(8 * place.scale);
      }
    }
  });

  test("picks a layout that suits the number of spots", () => {
    for (const title of TITLES) {
      for (const capacity of CAPACITIES) {
        const allowed = capacity <= 12 ? ["circle", "long"] : capacity <= 30 ? ["tables", "arcs", "rows"] : ["rows"];
        expect(allowed).toContain(planRoom(title, capacity).layout);
      }
    }
  });

  test("gives the same event the same room, however its name was typed", () => {
    expect(planRoom("  Rust night ", 30)).toEqual(planRoom("Rust night", 30));
  });

  test("uses every color and layout", () => {
    const rooms = Array.from({ length: 200 }, (_, i) => [planRoom(`Event ${i}`, 24), planRoom(`Event ${i}`, 8)]).flat();
    expect(new Set(rooms.map((room) => room.color))).toEqual(new Set(ROOM_COLORS));
    expect(new Set(rooms.map((room) => room.layout))).toEqual(new Set(["circle", "long", "tables", "arcs", "rows"]));
  });
});

describe.each(["wide", "narrow"] as const)("planAudience, %s", (size) => {
  test.each([10, 50, 70, 200])("seats %i people around the stage", (count) => {
    const { width, height, stage, places } = planAudience(count, size);
    expect(places).toHaveLength(count);
    expect(closest(places)).toBeGreaterThanOrEqual(27);
    for (const { x, y, scale } of places) {
      expect(x - 17 * scale).toBeGreaterThanOrEqual(0);
      expect(x + 17 * scale).toBeLessThanOrEqual(width);
      expect(y + 17 * scale).toBeLessThanOrEqual(height);
      expect(Math.hypot(x - stage.x, y - stage.y) - stage.r).toBeGreaterThanOrEqual(17 * scale);
    }
  });
});

describe("viewBoxFor", () => {
  test("a room of more than four spots keeps the whole floor", () => {
    expect(viewBoxFor(planRoom("Test night", 30), 30)).toBe("0 0 400 400");
  });

  test.each(TITLES.flatMap((t) => [1, 2, 3, 4].map((c) => [t, c] as const)))("%s with %i spot(s) is a smaller square holding every chair with margin", (title, capacity) => {
    const plan = planRoom(title, capacity);
    const [left, top, w, h] = viewBoxFor(plan, capacity).split(" ").map(Number);
    expect(w).toBe(h);
    expect(w).toBeLessThan(400);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(top + h).toBeLessThanOrEqual(400);
    for (const p of plan.places) {
      expect(p.x - left).toBeGreaterThanOrEqual(40);
      expect(left + w - p.x).toBeGreaterThanOrEqual(40);
      expect(p.y - top).toBeGreaterThanOrEqual(40);
      expect(top + h - p.y).toBeGreaterThanOrEqual(40);
    }
  });
});
