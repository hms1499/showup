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
  if (!path) return {};
  // A network failure keeps a preview without a title. The status stays 200: a 404 would hold the page until the ledger answers.
  const event = await eventCard(path.instance, path.id).catch(() => undefined);
  if (event === undefined) return {};
  if (!event) return { title: "Event not found", robots: { index: false } };
  const { title, description } = event;
  // This openGraph replaces the layout’s, so the site’s name is said again.
  return { title, description, openGraph: { title, description, siteName: "ShowUp" } };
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
