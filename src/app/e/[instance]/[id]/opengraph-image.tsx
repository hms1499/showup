import { ImageResponse } from "next/og";
import { BACK } from "@/components/Room";
import { parseEventPath } from "@/lib/config";
import { planRoom, ROOM_HEX } from "@/lib/room";
import { eventCard } from "@/lib/server/event-card";

export const alt = "The event’s room, seen from above";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * The event's room for link previews. Every chair is free, because chat apps keep
 * the first picture they get. No words: the preview shows the event's name beside it.
 */
export default async function Image({ params }: { params: Promise<{ instance: string; id: string }> }) {
  const { instance, id } = await params;
  const path = parseEventPath(instance, id);
  const event = path && (await eventCard(path.instance, path.id).catch(() => null));
  if (!event) return new Response(null, { status: 404 });

  const { color, places, furniture } = planRoom(event.title, event.capacity);
  const { floor, stage, chair } = ROOM_HEX[color];
  return new ImageResponse(
    (
      <div style={{ display: "flex", justifyContent: "center", width: "100%", height: "100%", background: floor }}>
        <svg width="630" height="630" viewBox="0 0 400 400">
          {furniture.map((item, i) =>
            item.kind === "round" ? (
              <circle key={i} cx={item.x} cy={item.y} r={item.r} fill={stage} />
            ) : (
              <rect key={i} x={item.x} y={item.y} width={item.width} height={item.height} rx="6" fill={stage} />
            ),
          )}
          {places.map(({ x, y, angle, scale }, i) => (
            <g key={i} fill="none" transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}>
              <rect x="-11.5" y="-12" width="23" height="19" rx="6" stroke={chair} strokeWidth="1.5" />
              <path d={BACK} stroke={chair} strokeWidth="4.6" strokeLinecap="round" />
              <path d={BACK} stroke={floor} strokeWidth="1.8" strokeLinecap="round" />
            </g>
          ))}
        </svg>
      </div>
    ),
    size,
  );
}
