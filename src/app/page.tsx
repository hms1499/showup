import { RecentEvents } from "@/components/RecentEvents";
import { SeatMap, type SeatState } from "@/components/SeatMap";
import { ButtonLink } from "@/components/ui";

// A room on the night: most people came, two seats stayed empty.
const room = (spot: number): SeatState =>
  spot === 19 ? "marked" : spot === 8 || spot === 23 ? "taken" : spot > 26 ? "free" : "here";

export default function Home() {
  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-x-16 gap-y-8 px-5 pt-4 pb-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:pt-14">
      <div className="flex flex-col items-start gap-6">
        <h1 className="text-2xl lg:text-3xl">Put down a deposit to save your spot. Show up and get it back.</h1>
        <p className="max-w-prose lg:text-lg">
          Free events fill up with people who never come. With ShowUp, each guest puts down a few dollars and gets
          them back at the door. The organizer never holds the money and can’t take it.
        </p>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <ButtonLink href="/new">Create an event</ButtonLink>
          <ButtonLink href="/demo" look="quiet">Try the 5-minute demo</ButtonLink>
        </div>
        <p className="text-sm">Test money only. Nothing here costs real dollars.</p>
        <RecentEvents />
      </div>
      <div className="order-first lg:order-none">
        <SeatMap capacity={30} stateOf={room} label="A room where 24 of 26 guests showed up" />
      </div>
    </main>
  );
}
