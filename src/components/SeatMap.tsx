export type SeatState = "free" | "taken" | "marked" | "here";

const COLORS: Record<SeatState, string> = {
  free: "bg-pale",
  taken: "bg-taken text-white",
  marked: "bg-mine font-extrabold",
  here: "bg-here text-white",
};

/**
 * The room at a glance. It is a picture, not a set of controls: with 200 seats
 * on a phone they are too small to press, so lists carry the actions.
 */
export function SeatMap({
  capacity,
  stateOf,
  label,
}: {
  capacity: number;
  stateOf: (spot: number) => SeatState;
  label: string;
}) {
  const size =
    capacity <= 40
      ? "gap-2 grid-cols-[repeat(auto-fill,minmax(44px,1fr))] sm:gap-3 sm:grid-cols-[repeat(auto-fill,minmax(56px,1fr))] sm:text-lg"
      : capacity <= 80
        ? "gap-1.5 text-sm grid-cols-[repeat(auto-fill,minmax(32px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(44px,1fr))]"
        : // Too small for numbers on a phone.
          "gap-1 text-[0px] grid-cols-[repeat(auto-fill,minmax(18px,1fr))] sm:gap-1.5 sm:text-sm sm:grid-cols-[repeat(auto-fill,minmax(34px,1fr))]";
  return (
    <div role="img" aria-label={label} className={`grid ${size}`}>
      {Array.from({ length: capacity }, (_, i) => (
        <span key={i} className={`seat ${COLORS[stateOf(i + 1)]}`}>
          {i + 1}
        </span>
      ))}
    </div>
  );
}

export function SeatKey({ items }: { items: [SeatState, string][] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
      {items.map(([state, text]) => (
        <li key={state} className="flex items-center gap-2">
          <span aria-hidden className={`size-4 rounded-[5px_5px_2px_2px] ${COLORS[state]}`} />
          {text}
        </li>
      ))}
    </ul>
  );
}
