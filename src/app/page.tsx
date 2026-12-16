import { Button, Field, Notice } from "@/components/ui";
import { SeatKey, SeatMap } from "@/components/SeatMap";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-5">
      <h1 className="text-2xl sm:text-3xl">ShowUp</h1>
      {[30, 70, 200].map((n) => (
        <SeatMap key={n} capacity={n} label="" stateOf={(s) => (s < 12 ? "here" : s < 19 ? "taken" : s === 19 ? "marked" : "free")} />
      ))}
      <SeatKey items={[["taken", "Taken"], ["marked", "Next spot"], ["free", "Free"]]} />
      <Field label="Name" hint="Public" error="Too long">{(c) => <input {...c} />}</Field>
      <Button>Save my spot, $5</Button><Button look="dark">Guest list</Button><Button look="quiet" disabled>Waiting</Button>
      <Notice>Info</Notice><Notice tone="good">Good</Notice><Notice tone="warning">Warn</Notice><Notice tone="problem">Problem</Notice>
    </main>
  );
}
