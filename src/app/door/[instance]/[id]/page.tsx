import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DoorPage } from "@/components/DoorPage";
import { EventLoading } from "@/components/EventStates";
import { parseEventPath } from "@/lib/config";

export const metadata: Metadata = { title: "Check-in" };

type Props = PageProps<"/door/[instance]/[id]">;

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<EventLoading />}>
      <Door params={params} />
    </Suspense>
  );
}

async function Door({ params }: Pick<Props, "params">) {
  const { instance, id } = await params;
  const path = parseEventPath(instance, id);
  if (!path) notFound();
  return <DoorPage {...path} />;
}
