import { Check } from "lucide-react";

export type SeatState = "free" | "taken" | "marked" | "here";

const COLORS: Record<SeatState, string> = {
  free: "bg-pale text-soft",
  taken: "bg-taken text-white",
  marked: "bg-mine font-bold text-ink",
  here: "bg-here text-white",
};
const FREE_ON_INK = "bg-white/12 text-white/80";

/**
 * The room at a glance. It is a picture, not a set of controls: with 200 seats
 * on a phone they are too small to press, so lists carry the actions.
 */
export function SeatMap({
  capacity,
  stateOf,
  label,
  onInk = false,
  arriving = false,
}: {
  capacity: number;
  stateOf: (spot: number) => SeatState;
  label: string;
  onInk?: boolean;
  /** Guests come in one after another, once, when the page opens. */
  arriving?: boolean;
}) {
  const size =
    capacity <= 40
      ? "gap-2 grid-cols-[repeat(auto-fill,minmax(44px,1fr))] sm:gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(52px,1fr))]"
      : capacity <= 80
        ? "gap-1.5 text-sm grid-cols-[repeat(auto-fill,minmax(32px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(42px,1fr))]"
        : // Too small for numbers on a phone.
          "gap-1 text-[0px] grid-cols-[repeat(auto-fill,minmax(18px,1fr))] sm:gap-1.5 sm:text-sm sm:grid-cols-[repeat(auto-fill,minmax(34px,1fr))]";
  return (
    <div role="img" aria-label={label} className={`grid ${size}`}>
      {Array.from({ length: capacity }, (_, i) => {
        const state = stateOf(i + 1);
        return (
          <span
            key={i}
            className={`seat relative ${state === "free" && onInk ? FREE_ON_INK : COLORS[state]} ${arriving && state === "here" ? "animate-arrive" : ""}`}
            // Out of order, the way people really come in.
            style={arriving ? { animationDelay: `${300 + ((i * 11) % capacity) * 55}ms` } : undefined}
          >
            {i + 1}
            {/* Green and blue look alike to some people. */}
            {state === "here" && capacity <= 40 && (
              <Check aria-hidden strokeWidth={4} className="absolute bottom-[7%] size-[22%]" />
            )}
          </span>
        );
      })}
    </div>
  );
}

export function SeatKey({ items, onInk = false }: { items: [SeatState, string][]; onInk?: boolean }) {
  return (
    <ul className={`flex flex-wrap gap-x-5 gap-y-1 text-sm ${onInk ? "text-white/80" : "text-soft"}`}>
      {items.map(([state, text]) => (
        <li key={state} className="flex items-center gap-2">
          <span aria-hidden className={`seat size-4 ${state === "free" && onInk ? FREE_ON_INK : COLORS[state]}`} />
          {text}
        </li>
      ))}
    </ul>
  );
}
