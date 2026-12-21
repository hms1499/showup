import type { Metadata } from "next";
import { RecentEvents } from "@/components/RecentEvents";
import { YourEvents } from "@/components/YourEvents";

export const metadata: Metadata = { title: "Your events" };

export default function Page() {
  return (
    <main className="flex-1">
      <YourEvents />
      <RecentEvents />
    </main>
  );
}
