import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventPage } from "@/components/EventPage";
import { EventLoading } from "@/components/EventStates";
import { parseEventPath } from "@/lib/config";
import { eventCard, isMissingEvent } from "@/lib/server/event-card";

type Props = PageProps<"/e/[instance]/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { instance, id } = await params;
  const path = parseEventPath(instance, id);
  if (!path) return {};
  try {
    const { title } = await eventCard(path.instance, path.id);
    return { title, openGraph: { title } };
  } catch (error) {
    // Network failures keep a preview without a title. The status stays 200: a 404 would hold the page until the ledger answers.
    return isMissingEvent(error) ? { title: "Event not found", robots: { index: false } } : {};
  }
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
