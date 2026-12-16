import type { Metadata } from "next";
import { EventForm } from "@/components/EventForm";

export const metadata: Metadata = { title: "Create an event" };

export default function Page() {
  return <EventForm />;
}
