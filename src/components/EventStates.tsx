import { CloudOff, type LucideIcon, RotateCw, SearchX } from "lucide-react";
import type { ReactNode } from "react";
import { planRoom, type RoomColor } from "@/lib/room";
import { Chair } from "./Room";
import { Button, ButtonLink, CARD } from "./ui";

/** The room beside the rest from a tablet up, and above it on a phone. */
export const EVENT_GRID = "grid gap-x-10 gap-y-4 md:grid-cols-[minmax(0,18.75rem)_minmax(0,1fr)] lg:grid-cols-[minmax(0,23.75rem)_minmax(0,1fr)] lg:gap-y-7";

export interface EventCard { title: string; capacity: number }

/** The shape of the event page, so nothing jumps when the event arrives. With a card, its name and color are there already. */
export function EventLoading({ card }: { card?: EventCard | null }) {
  return (
    <main data-page-room={card ? planRoom(card.title, card.capacity).color : undefined} className="page flex-1 pt-2 pb-16 lg:pt-5" aria-busy>
      <p role="status" className="sr-only">Loading the event</p>
      <div className={EVENT_GRID}>
        <div className="min-w-0 md:col-start-2 md:row-start-1">
          {card ? <h1 className="text-3xl lg:text-4xl">{card.title}</h1> : <div aria-hidden className="h-9 w-3/4 max-w-md animate-pulse rounded-control bg-line lg:h-11" />}
        </div>
        <div aria-hidden className="flex animate-pulse items-center gap-5 self-start md:col-start-1 md:row-span-2 md:row-start-1 md:block">
          <div className={`aspect-square w-24 shrink-0 rounded-card md:w-full ${card ? "bg-floor" : "bg-line"}`} />
          <div className="h-6 w-40 rounded bg-line md:mt-5" />
        </div>
        <div aria-hidden className="min-w-0 animate-pulse md:col-start-2 md:row-start-2">
          <div className="h-12 w-64 rounded-control bg-line" />
          <div className="mt-3 h-12 w-40 rounded-control bg-line lg:mt-4" />
          <div className={`${CARD} mt-4 h-64 lg:mt-7`} />
        </div>
      </div>
    </main>
  );
}

export function Dead({
  icon: Icon, title, children, action, color, id,
}: {
  id?: string;
  color?: RoomColor;
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  action: ReactNode;
}) {
  return (
    <main id={id} tabIndex={id ? -1 : undefined} data-page-room={color} className="page flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
      <span aria-hidden className="relative">
        <Chair state="free" className="size-32 rounded-card bg-floor" />
        <Icon className="absolute top-[35%] left-1/2 size-8 -translate-x-1/2 text-chair" />
      </span>
      <h1 className="mt-2 text-2xl lg:text-3xl">{title}</h1>
      <p className="max-w-md text-soft">{children}</p>
      <div className="mt-2 flex flex-col items-center gap-3">{action}</div>
    </main>
  );
}

export function EventMissing({ color }: { color?: RoomColor }) {
  return (
    <Dead color={color} icon={SearchX} title="We can’t find this event" action={<ButtonLink href="/">Go to the home page</ButtonLink>}>
      Check that you have the whole link, or ask the organizer to send it again.
    </Dead>
  );
}

export function EventOffline({ retry }: { retry: () => void }) {
  return (
    <Dead icon={CloudOff} title="We can’t load this event" action={<Button icon={RotateCw} onClick={retry}>Try again</Button>}>
      Your connection or the Stellar test network isn’t answering. Deposits are safe either way.
    </Dead>
  );
}
