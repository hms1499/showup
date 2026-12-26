import { CalendarPlus } from "lucide-react";
import { icsFileName, toIcs } from "@/lib/calendar";
import { Button, TEXT_ACTION } from "./ui";

/** Saves the event as a file that any calendar opens. A text action, or a button with `look`. */
export function AddToCalendar({ look, ...event }: Omit<Parameters<typeof toIcs>[0], "now"> & { look?: "main" | "soft" }) {
  function save() {
    const href = URL.createObjectURL(new Blob([toIcs(event)], { type: "text/calendar" }));
    Object.assign(document.createElement("a"), { href, download: icsFileName(event.title) }).click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  if (look) return <Button look={look} size="medium" icon={CalendarPlus} onClick={save}>Add to calendar</Button>;
  return (
    <button type="button" className={TEXT_ACTION} onClick={save}>
      <CalendarPlus aria-hidden className="size-4" />
      Add to calendar
    </button>
  );
}
