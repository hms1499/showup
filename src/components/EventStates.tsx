import { CloudOff, type LucideIcon, RotateCw, SearchX } from "lucide-react";
import type { ReactNode } from "react";
import { Button, ButtonLink, CARD } from "./ui";

/** The shape of the event page, so nothing jumps when the event arrives. */
export function EventLoading() {
  return (
    <main className="page flex-1 pt-6 pb-16 lg:pt-10" aria-busy>
      <p role="status" className="sr-only">Loading the event</p>
      <div aria-hidden className="grid animate-pulse gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-y-8">
        <div>
          <div className="h-10 w-3/4 max-w-md rounded-control bg-line" />
          <div className="mt-6 h-5 w-64 rounded bg-line" />
          <div className="mt-3 h-5 w-40 rounded bg-line" />
        </div>
        <div className={`${CARD} h-72 lg:row-span-2`} />
        <div className={`${CARD} grid grid-cols-6 gap-2 sm:grid-cols-10 sm:gap-2.5`}>
          {Array.from({ length: 30 }, (_, i) => (
            <span key={i} className="seat bg-pale" />
          ))}
        </div>
      </div>
    </main>
  );
}

export function Dead({
  icon: Icon, title, children, action,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  action: ReactNode;
}) {
  return (
    <main className="page flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
      <span aria-hidden className="seat size-20 bg-pale text-taken"><Icon className="size-9" /></span>
      <h1 className="mt-2 text-2xl lg:text-3xl">{title}</h1>
      <p className="max-w-md text-soft">{children}</p>
      <div className="mt-2 flex flex-col items-center gap-3">{action}</div>
    </main>
  );
}

export function EventMissing() {
  return (
    <Dead icon={SearchX} title="We can’t find this event" action={<ButtonLink href="/">Go to the home page</ButtonLink>}>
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
