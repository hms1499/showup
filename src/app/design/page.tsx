import { CalendarDays, MapPin, Play } from "lucide-react";
import type { Metadata } from "next";
import { AddUsdc } from "@/components/AddUsdc";
import { Logo } from "@/components/Logo";
import { Chair, Room, RoomKey, type SeatState } from "@/components/Room";
import { Button, CARD, Chip, Fact, Field, Notice } from "@/components/ui";
import { ROOM_COLORS } from "@/lib/room";

export const metadata: Metadata = { title: "Design system", robots: { index: false } };

const COLORS: [string, string, string][] = [
  ["Ink", "bg-ink", "Text, and the home page’s main button"],
  ["Floor", "bg-floor", "The room, and a ticket"],
  ["Stage", "bg-stage", "Stages and tables"],
  ["Chair", "bg-chair", "A taken chair, links, the main button"],
  ["Canvas", "bg-canvas", "Behind cards"],
  ["Soft", "bg-soft", "Secondary text"],
  ["Line", "bg-line", "Dividers and card edges"],
  ["Mine", "bg-mine", "Your chair and the logo, nothing else"],
  ["Alert", "bg-alert", "Went wrong, or can’t be undone"],
];
const TYPE: [string, string][] = [
  ["text-5xl font-bold tracking-tight", "5xl, the home page’s headline"],
  ["text-4xl font-bold tracking-tight", "4xl, page titles"],
  ["text-3xl font-bold tracking-tight", "3xl, page titles on a phone"],
  ["text-2xl font-bold tracking-tight", "2xl, section titles"],
  ["text-xl font-bold tracking-tight", "xl, what a card is about"],
  ["text-lg", "lg, introductions and large buttons"],
  ["text-base", "base, everything else"],
  ["text-sm text-soft", "sm, hints and fine print"],
];
const CHAIRS: [SeatState, string][] = [
  ["free", "Free: an outline"], ["taken", "Taken: filled in"], ["marked", "Yours: red"], ["here", "Arrived: someone sits down"],
  ["arrived", "You, checked in: yours, seated"],
];
const ROOMS: [string, number][] = [["Solo", 1], ["Founders’ breakfast", 12], ["Pottery for beginners", 30], ["A full hall", 200]];
const example = (spot: number): SeatState => (spot === 3 ? "marked" : spot % 4 === 0 ? "free" : spot % 5 === 0 ? "taken" : "here");

/** Every part of the interface, drawn by the code the app uses. The rules are in DESIGN.md. */
export default function Page() {
  return (
    <main className="page flex flex-1 flex-col gap-12 pt-8 pb-16 lg:pt-14 lg:pb-24">
      <header>
        <h1 className="text-3xl lg:text-4xl">Design system</h1>
        <p className="mt-4 max-w-prose text-lg text-soft">
          An event is a room seen from above. Chairs fill in, then people sit down. Everything else stays out of the way.
        </p>
      </header>

      <Part title="Chairs" rule="One drawing. Each state adds a layer, so it reads without color.">
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {CHAIRS.map(([state, text]) => (
            <li key={state}>
              <Chair state={state} number={19} className="w-full rounded-control bg-floor" />
              <p className="mt-2 text-sm">{text}</p>
            </li>
          ))}
        </ul>
        <RoomKey items={CHAIRS.map(([state, text]) => [state, text.split(":")[0]])} />
        <Logo />
      </Part>

      <Part title="Rooms" rule="The number of spots and the name decide the layout. The name picks one of five color pairs.">
        <ul className="grid gap-5 sm:grid-cols-2">
          {ROOMS.map(([title, capacity]) => (
            <li key={title}>
              <Room {...{ title, capacity }} stateOf={example} label={`A room with ${capacity} spots`} />
              <p className="mt-2 text-sm text-soft">{title}, {capacity === 1 ? "1 spot" : `${capacity} spots`}</p>
            </li>
          ))}
        </ul>
        <ul className="grid grid-cols-3 gap-4 sm:grid-cols-5">
          {ROOM_COLORS.map((color) => (
            <li key={color}>
              <Room title="Demo" capacity={12} color={color} stateOf={example} label={`The ${color} room`} />
              <p className="mt-2 text-sm text-soft">{color}</p>
            </li>
          ))}
        </ul>
      </Part>

      <Part title="Color" rule="White and ink everywhere. An event brings its own floor, tint and button.">
        <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {COLORS.map(([name, fill, use]) => (
            <li key={name} className="flex items-center gap-4">
              <span aria-hidden className={`size-12 shrink-0 rounded-control ring-1 ring-line ring-inset ${fill}`} />
              <span><strong>{name}</strong><br /><span className="text-sm text-soft">{use}</span></span>
            </li>
          ))}
        </ul>
      </Part>

      <Part title="Type" rule="One family, Reddit Sans. Sizes stay modest, because the room does the talking.">
        <ul className="flex flex-col gap-4">
          {TYPE.map(([style, text]) => <li key={style} className={`${style} [overflow-wrap:anywhere]`}>{text}</li>)}
        </ul>
      </Part>

      <Part title="Actions" rule="One solid button on a screen. The others are outlined or plain.">
        <div className="flex flex-wrap items-center gap-3">
          <Button icon={Play}>Main</Button>
          <Button look="dark">Dark</Button>
          <Button look="quiet">Quiet</Button>
          <Button look="ghost">Ghost</Button>
          <Button look="danger">Danger</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="medium">Medium</Button>
          <Button size="medium" busy>Working</Button>
          <Button size="medium" disabled>Not available</Button>
        </div>
      </Part>

      <Part title="Fields" rule="The label is always visible. An error says what to do, beside the field it’s about.">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Spots" hint="Up to 200">{(control) => <input {...control} defaultValue="30" />}</Field>
          <Field label="Event name" error="Give the event a name.">{(control) => <input {...control} />}</Field>
          <Field label="Time zone">{(control) => <select {...control}><option>Europe/Berlin</option></select>}</Field>
        </div>
      </Part>

      <Part title="Messages" rule="An icon and words carry the meaning. The tint only helps.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Notice>Follow your device’s prompt.</Notice>
          <Notice tone="good">$5 returned</Notice>
          <Notice tone="warning">This spot can’t be given up.</Notice>
          <Notice tone="problem">Can’t reach the network.</Notice>
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip>Full</Chip>
          <Chip tone="good">Open</Chip>
          <Chip tone="warning">Ended, check-in still open</Chip>
          <Chip tone="problem">Cancelled</Chip>
        </div>
        <ul className="flex flex-col gap-3">
          <Fact icon={CalendarDays}>Wed 20 Jan, 18:00–21:00 CET</Fact>
          <Fact icon={MapPin}>Kreuzberg, Berlin</Fact>
        </ul>
      </Part>

      <Part title="Money in" rule="People bring their own USDC. Say how much is needed, show where it goes, and wait for it.">
        <AddUsdc address="CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA" needed={50_000_000n} balance={30_000_000n} />
      </Part>
    </main>
  );
}

function Part({ title, rule, children }: { title: string; rule: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <div>
        <h2 className="text-xl">{title}</h2>
        <p className="mt-2 text-soft">{rule}</p>
      </div>
      <div className={`${CARD} flex flex-col gap-6`}>{children}</div>
    </section>
  );
}
