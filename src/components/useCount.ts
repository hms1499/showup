"use client";

import { useEffect, useRef, useState } from "react";

const TIME = 800;

/** Amounts that count to their new value together, in steps of `step`, so they always add up. */
export function useCount<T extends Record<string, number>>(target: T, step = 1): T {
  const [shown, setShown] = useState(target);
  const now = useRef(target);
  const key = JSON.stringify(target);
  useEffect(() => {
    const to: T = JSON.parse(key);
    const from = now.current;
    const start = performance.now();
    const time = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : TIME;
    let frame = requestAnimationFrame(function tick(at) {
      const part = time ? Math.min(1, Math.max(0, at - start) / time) : 1;
      now.current = part === 1 ? to : Object.fromEntries(
        Object.entries(to).map(([name, value]) => [name, Math.round((from[name] + (value - from[name]) * part) / step) * step]),
      ) as T;
      setShown(now.current);
      if (part < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [key, step]);
  return shown;
}
