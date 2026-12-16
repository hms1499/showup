"use client";

import { useEffect, useEffectEvent, useRef } from "react";

/** The same ticket stays in view for a while; one look is enough. */
const SAME_TICKET_MS = 4_000;

export function Scanner({ onScan, onBlocked }: { onScan: (text: string) => void; onBlocked: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const scanned = useEffectEvent(onScan);
  const blocked = useEffectEvent(onBlocked);

  useEffect(() => {
    let stopped = false;
    let stop = () => {};
    let last = { text: "", at: 0 };
    void import("qr-scanner").then(async ({ default: QrScanner }) => {
      if (stopped || !video.current) return;
      const scanner = new QrScanner(
        video.current,
        ({ data }) => {
          const now = Date.now();
          const repeat = data === last.text && now - last.at < SAME_TICKET_MS;
          last = { text: data, at: now };
          if (!repeat) scanned(data);
        },
        { preferredCamera: "environment", returnDetailedScanResult: true, maxScansPerSecond: 10 },
      );
      stop = () => scanner.destroy();
      await scanner.start();
    }).catch(() => !stopped && blocked());
    return () => {
      stopped = true;
      stop();
    };
  }, []);

  return (
    <div className="relative h-64 overflow-hidden rounded-[24px_24px_10px_10px] bg-ink lg:h-72">
      <video ref={video} muted playsInline aria-label="Camera" className="size-full object-cover" />
      <svg
        aria-hidden viewBox="0 0 100 100" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round"
        className="pointer-events-none absolute inset-0 m-auto h-3/4"
      >
        <path d="M2 24V8a6 6 0 0 1 6-6h16M76 2h16a6 6 0 0 1 6 6v16M98 76v16a6 6 0 0 1-6 6H76M24 98H8a6 6 0 0 1-6-6V76" />
      </svg>
    </div>
  );
}
