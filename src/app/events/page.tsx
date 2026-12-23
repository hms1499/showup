import type { Metadata } from "next";
import { YourEvents } from "@/components/YourEvents";

export const metadata: Metadata = { title: "Your events" };

export default function Page() {
  return (
    <main className="flex-1">
      <YourEvents />
    </main>
  );
}
