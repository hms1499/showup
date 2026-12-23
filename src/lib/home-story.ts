import type { SeatState } from "@/components/Room";
import type { Furniture, Place } from "./room";

/** The home page's example event: 25 spots at $5, told in four scenes by one room. */
export const SCENES = ["link", "ticket", "door", "after"] as const;
export type Scene = (typeof SCENES)[number];
export const SPOTS = 25;

/** The same evening in a wide hall: three curved rows facing the stage. Only the home page draws it. */
const CENTER = { x: 572, y: -900 };
const ROWS = [
  { r: 1042, seats: 7, step: 112 },
  { r: 1136, seats: 8, step: 112 },
  { r: 1230, seats: 10, step: 106 },
];
// Rounded, because the server's and the browser's sines may differ in the last digit.
const round = (n: number) => Math.round(n * 10) / 10;
export const WIDE_ROOM: { width: number; height: number; places: Place[]; furniture: Furniture[] } = {
  width: 1144,
  height: 408,
  furniture: [{ kind: "round", ...CENTER, r: 962 }],
  places: ROWS.flatMap(({ r, seats, step }) =>
    Array.from({ length: seats }, (_, i) => {
      const turn = ((i - (seats - 1) / 2) * step) / r;
      return {
        x: round(CENTER.x + Math.sin(turn) * r), y: round(CENTER.y + Math.cos(turn) * r), angle: round((-turn * 180) / Math.PI), scale: 2,
      };
    }),
  ),
};

const YOURS = 19;
const MISSED = [8, 15];
const TAKEN = 21; // spots 1 to 21; nobody took the rest
const DEPOSIT = 5;

export function seatIn(scene: Scene, spot: number): SeatState {
  if (scene === "link" || spot > TAKEN) return "free";
  if (MISSED.includes(spot)) return "taken";
  if (scene === "after") return "free";
  if (spot === YOURS) return scene === "door" ? "arrived" : "marked";
  return scene === "door" ? "here" : "taken";
}

/** In dollars. `you` is the organizer, who never gets any. */
export function moneyIn(scene: Scene): { held: number; back: number; fund: number; you: 0 } {
  const missed = MISSED.length * DEPOSIT;
  const back = TAKEN * DEPOSIT - missed;
  if (scene === "link") return { held: 0, back: 0, fund: 0, you: 0 };
  if (scene === "ticket") return { held: back + missed, back: 0, fund: 0, you: 0 };
  if (scene === "door") return { held: missed, back, fund: 0, you: 0 };
  return { held: 0, back, fund: missed, you: 0 };
}
