import { Chair, Room } from "@/components/Room";

/** A step of the home page's example event, drawn with the ticket stub, the door's result band and the room. */
export function StoryArt({ step, fund }: { step: "link" | "ticket" | "door" | "empty"; fund?: string }) {
  return (
    <div aria-hidden className="w-full min-w-0 max-w-72">
      {step === "link" && (
        <div className="w-36 max-w-full">
          <Room title="Clay night" capacity={12} stateOf={() => "free"} label="A room with every chair free" />
        </div>
      )}
      {step === "ticket" && (
        <div className="flex items-center gap-3 rounded-control bg-floor p-3">
          <Chair state="marked" number={19} className="size-14 shrink-0" />
          <p className="text-card font-semibold tracking-tight">Spot 19 is yours</p>
        </div>
      )}
      {step === "door" && (
        <div className="flex items-center gap-3 rounded-control bg-ink p-3 text-white">
          <div className="shrink-0 rounded-control bg-floor p-1">
            <Chair state="here" number={19} className="size-14" />
          </div>
          <p className="font-bold tracking-tight">
            Spot 19 is here
            <span className="block font-semibold">$5 returned</span>
          </p>
        </div>
      )}
      {step === "empty" && (
        <div className="flex flex-wrap items-center gap-3 rounded-control bg-floor p-3">
          <Chair state="free" className="size-12 shrink-0" />
          <Chair state="free" className="size-12 shrink-0" />
          {/* Below the chairs when the text is large, never a letter per line. */}
          <p className="min-w-0 flex-1 basis-32 text-sm font-semibold [overflow-wrap:anywhere]">To {fund ?? "its fund"}</p>
        </div>
      )}
    </div>
  );
}
