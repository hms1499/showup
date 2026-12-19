import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventPage } from "@/components/EventPage";
import { EventLoading } from "@/components/EventStates";
import { parseEventPath } from "@/lib/config";
import { eventCard } from "@/lib/server/event-card";

type Props = PageProps<"/e/[instance]/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { instance, id } = await params;
  const path = parseEventPath(instance, id);
  // A preview without a title beats a page that fails because the network did.
  const event = path && (await eventCard(path.instance, path.id).catch(() => null));
  return event ? { title: event.title, openGraph: { title: event.title } } : {};
}

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<EventLoading />}>
      <Event params={params} />
    </Suspense>
  );
}

async function Event({ params }: Pick<Props, "params">) {
  const { instance, id } = await params;
  const path = parseEventPath(instance, id);
  if (!path) notFound();
  // Not awaited: the page reads the ledger itself, and must not wait for this.
  return <EventPage {...path} card={eventCard(path.instance, path.id).catch(() => null)} />;
}
