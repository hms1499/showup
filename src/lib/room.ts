/** Which room an event gets, and where its chairs stand. `Room.tsx` draws it. */

// The order decides who gets what: moving one repaints events people already know.
export const ROOM_COLORS = ["stone", "mint", "butter", "blush", "sky"] as const;
export type RoomColor = (typeof ROOM_COLORS)[number];
/** The same as in globals.css, for pictures drawn without a stylesheet. */
export const ROOM_HEX: Record<RoomColor, { floor: string; stage: string; chair: string }> = {
  stone: { floor: "#d9dee2", stage: "#eaedef", chair: "#33424e" },
  mint: { floor: "#bfe3cf", stage: "#d6efe0", chair: "#1f5a41" },
  butter: { floor: "#f7dc8a", stage: "#fbe9b5", chair: "#6b3f12" },
  blush: { floor: "#f5c3cc", stage: "#f9d9df", chair: "#7e2440" },
  sky: { floor: "#a9d5f2", stage: "#c6e4f7", chair: "#1e4668" },
};
export type RoomLayout = "circle" | "long" | "tables" | "arcs" | "rows";
/** A chair at scale 1 fits in a circle of radius 17. At angle 0 it faces up. */
export interface Place { x: number; y: number; angle: number; scale: number }
export type Furniture =
  | { kind: "round"; x: number; y: number; r: number }
  | { kind: "block"; x: number; y: number; width: number; height: number };
export interface RoomPlan { color: RoomColor; layout: RoomLayout; places: Place[]; furniture: Furniture[] }

type Arranged = Pick<RoomPlan, "places" | "furniture">;
const LAYOUTS: Record<RoomLayout, (count: number) => Arranged> = { circle, long, tables, arcs, rows };

/** The same name and size always give the same room, so nothing has to be stored. */
export function planRoom(title: string, capacity: number): RoomPlan {
  const seed = hash(title.trim());
  const fitting: RoomLayout[] =
    capacity <= 12 ? ["circle", "long"] : capacity <= 30 ? ["tables", "arcs", "rows"] : ["rows"];
  const layout = fitting[(seed >>> 8) % fitting.length];
  return { color: ROOM_COLORS[seed % ROOM_COLORS.length], layout, ...LAYOUTS[layout](capacity) };
}

/** FNV-1a. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

// Rounded, because the server's and the browser's sines may differ in the last digit.
const round = (n: number) => Math.round(n * 10) / 10;
const place = (x: number, y: number, angle: number, scale: number): Place => ({
  x: round(x), y: round(y), angle: round(angle), scale: Math.floor(scale * 100) / 100,
});

/** `turn` is clockwise from the top, in radians, and the chair faces the middle. */
function around(cx: number, cy: number, r: number, turn: number, scale: number): Place {
  return place(cx + Math.sin(turn) * r, cy - Math.cos(turn) * r, (turn * 180) / Math.PI + 180, scale);
}

function circle(count: number): Arranged {
  return {
    places: Array.from({ length: count }, (_, i) => around(200, 200, 122, (2 * Math.PI * i) / count, 1.35)),
    furniture: [{ kind: "round", x: 200, y: 200, r: 64 }],
  };
}

function long(count: number): Arranged {
  const pairs = Math.ceil(count / 2);
  const step = Math.min(62, 224 / Math.max(pairs - 1, 1));
  const top = 200 - ((pairs - 1) * step) / 2;
  return {
    places: Array.from({ length: count }, (_, i) =>
      place(i % 2 ? 264 : 136, top + Math.floor(i / 2) * step, i % 2 ? -90 : 90, 1.12),
    ),
    furniture: [{ kind: "block", x: 168, y: top - 28, width: 64, height: (pairs - 1) * step + 56 }],
  };
}

const TABLES: Record<number, [number, number][]> = {
  3: [[108, 118], [292, 118], [200, 284]],
  4: [[104, 104], [296, 104], [104, 296], [296, 296]],
  5: [[94, 94], [306, 94], [200, 200], [94, 306], [306, 306]],
};

function tables(count: number): Arranged {
  const spots = TABLES[Math.ceil(count / 6)];
  const scale = spots.length === 5 ? 0.95 : 1.2;
  const places = spots.flatMap(([x, y], t) => {
    const seats = Math.floor(count / spots.length) + (t < count % spots.length ? 1 : 0);
    return Array.from({ length: seats }, (_, i) => around(x, y, 52.6 * scale, Math.PI / 6 + (2 * Math.PI * i) / seats, scale));
  });
  return { places, furniture: spots.map(([x, y]) => ({ kind: "round", x, y, r: 28.4 * scale })) };
}

function arcs(count: number): Arranged {
  const stage = { x: 200, y: 0, r: 92 };
  return {
    places: curved(count, { stage, width: 400, height: 400, top: 90, largest: 1.3 }),
    furniture: [{ kind: "round", ...stage }],
  };
}

function rows(count: number): Arranged {
  let best = { columns: 1, pitch: 0, aisle: 0 };
  for (let columns = 1; columns <= 20; columns++) {
    const aisle = columns >= 4 && columns % 2 === 0 ? 14 : 0;
    const pitch = Math.min(54, (360 - aisle) / columns, 280 / Math.ceil(count / columns));
    if (pitch > best.pitch) best = { columns, pitch, aisle };
  }
  const { columns, pitch, aisle } = best;
  const left = 200 - ((columns - 1) * pitch + aisle) / 2;
  const top = 104 + (280 - Math.ceil(count / columns) * pitch) / 2 + pitch / 2;
  return {
    places: Array.from({ length: count }, (_, i) => {
      const column = i % columns;
      return place(left + column * pitch + (column >= columns / 2 ? aisle : 0), top + Math.floor(i / columns) * pitch, 0, pitch / 43);
    }),
    furniture: [{ kind: "block", x: 110, y: 30, width: 180, height: 48 }],
  };
}

interface Hall { stage: { x: number; y: number; r: number }; width: number; height: number; top: number; largest: number }

/** Curved rows facing the stage, in the largest chairs that fit. The last row fills from the middle. */
function curved(count: number, { stage, width, height, top, largest }: Hall): Place[] {
  for (let scale = largest; ; scale -= 0.02) {
    const places: Place[] = [];
    for (let r = stage.r + 24 * scale; stage.y + r + 18 * scale <= height; r += 47 * scale) {
      const widest = Math.min(Math.asin(Math.min(1, (width / 2 - 18 * scale) / r)), Math.acos(Math.min(1, (top - stage.y) / r)));
      const step = (45 * scale) / r;
      const seats = Math.min(Math.floor((2 * widest) / step) + 1, count - places.length);
      for (let i = 0; i < seats; i++) {
        const turn = (i - (seats - 1) / 2) * step;
        places.push(place(stage.x + Math.sin(turn) * r, stage.y + Math.cos(turn) * r, (-turn * 180) / Math.PI, scale));
      }
      if (places.length === count) return places;
    }
    // shortcut: ends because scale shrinks until 200 chairs fit, raise the cap of 200 only with a test.
  }
}

/** Rooms of up to four spots are drawn zoomed in on their chairs and furniture, in a square. Rendering only. */
export function viewBoxFor(plan: RoomPlan, capacity: number): string {
  if (capacity > 4) return "0 0 400 400";
  const MARGIN = 40;
  const xs: number[] = [];
  const ys: number[] = [];
  for (const { x, y, scale } of plan.places) {
    xs.push(x - 17 * scale, x + 17 * scale);
    ys.push(y - 17 * scale, y + 17 * scale);
  }
  for (const f of plan.furniture) {
    if (f.kind === "round") { xs.push(f.x - f.r, f.x + f.r); ys.push(f.y - f.r, f.y + f.r); }
    else { xs.push(f.x, f.x + f.width); ys.push(f.y, f.y + f.height); }
  }
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const side = Math.min(400, Math.max(x1 - x0, y1 - y0) + 2 * MARGIN);
  const left = Math.min(Math.max((x0 + x1) / 2 - side / 2, 0), 400 - side);
  const top = Math.min(Math.max((y0 + y1) / 2 - side / 2, 0), 400 - side);
  return `${round(left)} ${round(top)} ${round(side)} ${round(side)}`;
}

/** The home page's room: the headline stands on the stage and everyone faces it. */
export function planAudience(count: number, size: "wide" | "narrow") {
  const hall: Hall =
    size === "wide"
      ? { stage: { x: 640, y: -150, r: 650 }, width: 1280, height: 800, top: 190, largest: 1.9 }
      : { stage: { x: 195, y: -420, r: 452 }, width: 390, height: 360, top: 0, largest: 1.1 };
  return { width: hall.width, height: hall.height, stage: hall.stage, places: curved(count, hall) };
}
