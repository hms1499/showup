import { CalendarDays, Fingerprint, List, MapPin, ScanLine } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { Logo } from "./Logo";
import { QrCode } from "./QrCode";
import { Chair, Room, type SeatState } from "./Room";
import { SideScroll } from "./SideScroll";
import { Button, CARD, CHOICE, CHOICE_BAR, Fact } from "./ui";

// The same event as in the story above: spot 19 of 25.
const seat = (spot: number): SeatState => (spot < 19 ? "taken" : spot === 19 ? "marked" : "free");
const room = (stateOf: (spot: number) => SeatState) => <Room title="Open mic" capacity={25} stateOf={stateOf} label="" />;

/** What an organizer and a guest see, in pictures made of the app's own parts. */
export function HomeViews() {
  return (
    // On a phone they pass by sideways.
    <SideScroll
      aria-label="Three screens of ShowUp"
      className="-mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-2 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-8 lg:overflow-visible lg:px-0"
    >
      <View turn={0} title="Your guest saves a spot" text="The deposit, and how to get it back, in plain sight.">
        <p className="text-section font-bold tracking-tight">Open mic</p>
        <div className="flex items-center gap-4">
          <div className="w-24 shrink-0">{room(seat)}</div>
          <p className="font-semibold">7 of 25 spots left</p>
        </div>
        <ul className="flex flex-col gap-2">
          <Fact icon={CalendarDays}>Thu, Jan 14, 7:00 PM</Fact>
          <Fact icon={MapPin}>The Print Room</Fact>
        </ul>
        <div className={`${CARD} flex flex-col gap-3 p-5!`}>
          <div className="flex items-center gap-3">
            <Chair state="marked" number={19} className="size-12 rounded-control bg-floor" />
            <p className="text-card font-bold tracking-tight">Spot 19 is free</p>
          </div>
          <p>Put down $5 to save your spot. Show up and get it back.</p>
          <Button icon={Fingerprint} className="w-full">Save my spot, $5</Button>
        </div>
      </View>
      <View turn={1} title="They get a ticket" text="It opens again from the same link.">
        <p className="text-section font-bold tracking-tight">Open mic</p>
        <div className="overflow-hidden rounded-card bg-white ring-1 ring-line go:animate-ticket [--wait:700ms]">
          <div className="flex items-center gap-3 border-b-2 border-dashed border-chair/40 bg-floor p-4">
            <Chair state="marked" number={19} className="size-16 shrink-0" />
            <p className="text-card font-bold tracking-tight">Spot 19 is yours</p>
          </div>
          <div className="mx-auto w-40 pt-3"><QrCode text="An example ticket from ShowUp" label="" /></div>
          <p className="p-4 text-center">Show this at the door and get your $5 back.</p>
        </div>
        <ul className="flex flex-col gap-2">
          <Fact icon={CalendarDays}>Thu, Jan 14, 7:00 PM</Fact>
          <Fact icon={MapPin}>The Print Room</Fact>
        </ul>
      </View>
      <View turn={2} title="You check them in" text="From your phone. Helpers can check people in too.">
        <p className="text-card font-bold tracking-tight">Open mic</p>
        <div className="relative grid min-h-0 flex-1 place-items-center rounded-card bg-ink text-white">
          <ScanLine className="size-20" strokeWidth={1} />
          <span className="absolute inset-x-6 top-1/2 h-0.5 rounded-full bg-floor opacity-0 go:animate-scan [--wait:700ms]" />
        </div>
        <div className="flex items-center gap-3 rounded-control bg-ink p-3 text-white go:animate-arrive [--wait:1700ms]">
          <div className="shrink-0 rounded-control bg-floor p-1"><Chair state="here" number={19} className="size-12" /></div>
          <p className="font-bold">Spot 19 is here<span className="block font-semibold">$5 returned</span></p>
        </div>
        <p className="text-card font-bold tracking-tight">12 of 21 arrived</p>
        <div className={CHOICE_BAR}>
          <span className={`${CHOICE} bg-white ring-2 ring-ink`}><ScanLine className="size-5" />Scan</span>
          <span className={CHOICE}><List className="size-5" />Guest list</span>
        </div>
      </View>
    </SideScroll>
  );
}

function View({ turn, title, text, children }: { turn: number; title: string; text: string; children: ReactNode }) {
  return (
    <li style={{ "--wait": `${turn * 140}ms` } as CSSProperties} className="w-[min(19rem,80vw)] shrink-0 wait:opacity-0 go:animate-arrive snap-center lg:w-auto">
      {/* A picture: nothing in it can be pressed or is read out. */}
      <div inert aria-hidden className="flex h-150 max-w-80 max-[22rem]:h-155 mx-auto flex-col gap-4 overflow-hidden rounded-[2.75rem] border-[9px] border-ink bg-canvas px-4 py-5 select-none">
        <Logo />
        {children}
      </div>
      <h3 className="mt-6 text-center text-card">{title}</h3>
      <p className="mx-auto mt-1 max-w-72 text-center text-soft">{text}</p>
    </li>
  );
}
