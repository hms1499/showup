import { CalendarDays, MapPin, Play } from "lucide-react";
import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { SeatKey, SeatMap, type SeatState } from "@/components/SeatMap";
import { Button, CARD, Chip, Fact, Field, Notice } from "@/components/ui";

export const metadata: Metadata = { title: "Design system", robots: { index: false } };

const COLORS: [string, string, string][] = [
  ["Ink", "bg-ink", "Text, and panels that lead"],
  ["Soft", "bg-soft", "Secondary text"],
  ["Canvas", "bg-canvas", "Behind cards"],
  ["Pale", "bg-pale", "A free seat, quiet fills"],
  ["Line", "bg-line", "Dividers and card edges"],
  ["Taken", "bg-taken", "A taken seat, links, focus"],
  ["Mine", "bg-mine", "Your seat, and the one main action"],
  ["Here", "bg-here", "Arrived, deposit returned"],
  ["Alert", "bg-alert", "Something went wrong"],
];
const TYPE: [string, string][] = [
  ["text-5xl font-bold tracking-tight", "5xl, the home page’s headline"],
  ["text-4xl font-bold tracking-tight", "4xl, page titles"],
  ["text-3xl font-bold tracking-tight", "3xl, page titles on a phone"],
  ["text-2xl font-bold tracking-tight", "2xl, what a card is about"],
  ["text-xl font-bold tracking-tight", "xl, section titles"],
  ["text-lg", "lg, introductions and large buttons"],
  ["text-base", "base, everything else"],
  ["text-sm text-soft", "sm, hints and fine print"],
];
const SEATS: SeatState[] = ["here", "here", "taken", "marked", "taken", "free", "free", "free"];

/** Every part of the interface, drawn by the code the app uses. The rules are in DESIGN.md. */
export default function Page() {
  return (
    <main className="page flex flex-1 flex-col gap-12 pt-8 pb-16 lg:pt-14 lg:pb-24">
      <header>
        <h1 className="text-3xl lg:text-4xl">Design system</h1>
        <p className="mt-4 max-w-prose text-lg text-soft">
          An event is a room of numbered seats, and color is their state. Everything else stays out of the way.
        </p>
      </header>

      <Part title="Seats" rule="Only seats are seat-shaped. Everything else has even corners.">
        <div className="max-w-xl">
          <SeatMap capacity={8} stateOf={(spot) => SEATS[spot - 1]} label="One seat in each state" />
        </div>
        <SeatKey items={[["free", "Free"], ["taken", "Taken"], ["marked", "Yours, or being looked at"], ["here", "Arrived"]]} />
        <Logo />
      </Part>

      <Part title="Color" rule="Each color has one meaning. If a fill isn’t a state or the main action, it’s white, pale or ink.">
        <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {COLORS.map(([name, fill, use]) => (
            <li key={name} className="flex items-center gap-4">
              <span aria-hidden className={`size-12 shrink-0 rounded-control ring-1 ring-line ring-inset ${fill}`} />
              <span><strong>{name}</strong><br /><span className="text-sm text-soft">{use}</span></span>
            </li>
          ))}
        </ul>
      </Part>

      <Part title="Type" rule="One family, Bricolage Grotesque. Headings are bold, labels and actions semibold, the rest regular.">
        <ul className="flex flex-col gap-4">
          {TYPE.map(([style, text]) => <li key={style} className={`${style} [overflow-wrap:anywhere]`}>{text}</li>)}
        </ul>
      </Part>

      <Part title="Actions" rule="One amber button on a screen. The others are ink, outlined or plain.">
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
