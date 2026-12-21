import { type Furniture, type Place, planAudience, planRoom, type RoomColor, viewBoxFor } from "@/lib/room";

export type SeatState = "free" | "taken" | "marked" | "here" | "arrived";

export const BACK = "M-12.5 11Q0 19 12.5 11";
const SHIRTS = ["#ffffff", "#f0b92d", "#f3a0b4", "#b9a4e0", "#e9e4da", "#d7e36b"];
const TROUSERS = ["#22303c", "#6e7f8d", "#4a3a34"];
const HAIR = ["#2a1c16", "#5a3a22", "#161c18", "#8a5a2b", "#c9a25e", "#6b3a2a"];

/** Somebody. The clothes come from the spot's number and say nothing about the guest. */
function Person({ spot, delay }: { spot: number; delay?: number }) {
  const seed = Math.imul(spot + 11, 2654435761) >>> 0;
  const shirt = SHIRTS[(seed >>> 9) % SHIRTS.length];
  return (
    <g className={delay === undefined ? undefined : "animate-sit"} style={delay ? { animationDelay: `${delay}ms` } : undefined}>
      <path d="M-5.2 0V-13.5M5.2 0V-13.5" stroke={TROUSERS[(seed >>> 20) % TROUSERS.length]} strokeWidth="6.6" strokeLinecap="round" />
      <path d="M-10.5 5.5V-3.5M10.5 5.5V-3.5" stroke={shirt} strokeWidth="5.6" strokeLinecap="round" />
      <rect x="-13.3" width="26.6" height="10.6" rx="5.3" fill={shirt} />
      <circle cy="4" r="6.9" fill={HAIR[(seed >>> 15) % HAIR.length]} />
    </g>
  );
}

/** The chair never changes. `arrived` is yours (red) with a person in it. Each state adds a layer, so it reads without color. */
function ChairShape({ state, spot, delay }: { state: SeatState; spot: number; delay?: number }) {
  if (state === "free") {
    return (
      <g fill="none" className="stroke-chair">
        <rect x="-11.5" y="-12" width="23" height="19" rx="6" strokeWidth="1.5" />
        <path d={BACK} strokeWidth="4.6" strokeLinecap="round" />
        <path d={BACK} className="stroke-floor" strokeWidth="1.8" strokeLinecap="round" />
      </g>
    );
  }
  return (
    <>
      <g className={state === "marked" || state === "arrived" ? "fill-mine stroke-mine" : "fill-chair stroke-chair"}>
        <rect x="-12.2" y="-12.7" width="24.4" height="20.4" rx="6.5" stroke="none" />
        <path d={BACK} fill="none" strokeWidth="4.6" strokeLinecap="round" />
      </g>
      {(state === "here" || state === "arrived") && <Person {...{ spot, delay }} />}
    </>
  );
}

const inkOn = (state: SeatState) => (state === "free" ? "fill-chair" : "fill-white");

/** One chair by itself, beside words that say the same. Put it on the floor: `bg-floor`. */
export function Chair({
  state, number, lively = false, className,
}: {
  state: SeatState;
  number?: number;
  /** The person sits down, instead of just being there. */
  lively?: boolean;
  className?: string;
}) {
  return (
    <svg aria-hidden viewBox="-22 -22 44 44" className={className}>
      <ChairShape state={state} spot={number ?? 4} delay={lively ? 0 : undefined} />
      {number !== undefined && state !== "here" && state !== "arrived" && (
        <text y="1.7" textAnchor="middle" fontSize={number > 99 ? 11 : 13} className={`font-semibold ${inkOn(state)}`}>{number}</text>
      )}
    </svg>
  );
}

const at = ({ x, y, angle, scale }: Place) => ({
  transform: `translate(${x}px, ${y}px) rotate(${angle}deg) scale(${scale})`,
});

function Piece({ item }: { item: Furniture }) {
  return item.kind === "round" ? (
    <circle cx={item.x} cy={item.y} r={item.r} className="fill-stage" />
  ) : (
    <rect x={item.x} y={item.y} width={item.width} height={item.height} rx="6" className="fill-stage" />
  );
}

/**
 * An event's room from above. It is a picture, not a set of controls: with 200
 * chairs on a phone they are too small to press, so lists carry the actions.
 */
export function Room({
  title, capacity, stateOf, label, color, lively = false,
}: {
  /** With the capacity, it decides the layout and the color. */
  title: string;
  capacity: number;
  stateOf: (spot: number) => SeatState;
  label: string;
  color?: RoomColor;
  /** People sit down as they arrive, instead of just being there. */
  lively?: boolean;
}) {
  const plan = planRoom(title, capacity);
  // Too small to read on a phone above 40, anywhere above 80, and in a room drawn small (inside an `@container`).
  const numbers = capacity <= 40 ? "@max-3xs:hidden" : "max-sm:hidden @max-3xs:hidden";
  return (
    <svg role="img" aria-label={label} viewBox={viewBoxFor(plan, capacity)} data-room={color ?? plan.color} className="block h-auto w-full rounded-card bg-floor">
      {plan.furniture.map((item, i) => <Piece key={i} item={item} />)}
      {plan.places.map((place, i) => {
        const spot = i + 1;
        const state = stateOf(spot);
        // The number stays upright however the chair is turned.
        const turn = (place.angle * Math.PI) / 180;
        return (
          <g key={spot} data-seat={state}>
            <g className="chair-place" style={at(place)}>
              <ChairShape state={state} spot={spot} delay={lively ? 0 : undefined} />
            </g>
            {capacity <= 80 && state !== "here" && state !== "arrived" && (
              <text
                aria-hidden
                x={(place.x + Math.sin(turn) * 2.5 * place.scale).toFixed(1)}
                y={(place.y - Math.cos(turn) * 2.5 * place.scale + 4.3 * place.scale).toFixed(1)}
                textAnchor="middle"
                fontSize={(12.5 * place.scale).toFixed(1)}
                className={`font-semibold ${inkOn(state)} ${numbers}`}
              >
                {spot}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** A full house for the home page. Two drawings, because a phone has no room beside the headline. */
export function Audience({ count, size, className }: { count: number; size: "wide" | "narrow"; className: string }) {
  const { width, height, stage, places } = planAudience(count, size);
  return (
    <svg aria-hidden viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMin meet" className={className}>
      <circle cx={stage.x} cy={stage.y} r={stage.r} className="fill-stage" />
      {places.map((place, i) => {
        // Most people came, a few chairs wait, and one is yours.
        const mixed = (i * 37 + 13) % 100;
        const state: SeatState = i === 7 ? "marked" : mixed < 76 ? "here" : mixed < 85 ? "taken" : "free";
        return (
          <g key={i} data-seat={state} className="chair-place" style={at(place)}>
            <ChairShape state={state} spot={i + 1} delay={150 + ((i * 11) % 50) * 18} />
          </g>
        );
      })}
    </svg>
  );
}

export function RoomKey({ items }: { items: [SeatState, string][] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">
      {items.map(([state, text]) => (
        <li key={state} className="flex items-center gap-2">
          <Chair state={state} className="size-7 rounded-md bg-floor" />
          {text}
        </li>
      ))}
    </ul>
  );
}
