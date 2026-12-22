import type { SeatState } from "@/components/Room";

/** The home page's example event: 25 spots at $5, told in four scenes by one room. */
export const SCENES = ["link", "ticket", "door", "after"] as const;
export type Scene = (typeof SCENES)[number];
export const SPOTS = 25;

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
