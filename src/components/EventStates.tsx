import type { ReactNode } from "react";
import { Button, ButtonLink } from "./ui";

export function EventLoading() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-4 lg:pt-10" aria-busy>
      <p role="status">Loading the event</p>
      <div aria-hidden className="mt-6 grid grid-cols-6 gap-2 lg:max-w-2xl lg:grid-cols-10 lg:gap-3">
        {Array.from({ length: 30 }, (_, i) => (
          <span key={i} className="seat bg-pale" />
        ))}
      </div>
    </main>
  );
}

export function Dead({ title, children, action }: { title: string; children: ReactNode; action: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-start gap-5 px-5 pt-10">
      <h1 className="text-2xl">{title}</h1>
      <p className="max-w-prose">{children}</p>
      {action}
    </main>
  );
}

export function EventMissing() {
  return (
    <Dead title="We can’t find this event" action={<ButtonLink href="/">Go to the home page</ButtonLink>}>
      Check that you have the whole link, or ask the organizer to send it again.
    </Dead>
  );
}

export function EventOffline({ retry }: { retry: () => void }) {
  return (
    <Dead title="We can’t load this event" action={<Button onClick={retry}>Try again</Button>}>
      Your connection or the Stellar test network isn’t answering. Deposits are safe either way.
    </Dead>
  );
}
