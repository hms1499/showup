"use client";

import { type ComponentProps, useEffect, useRef } from "react";

/**
 * Plays what is inside once, when it scrolls into view: the `wait:` and `go:` styles.
 * Without JavaScript, with reduced motion or when already on screen, everything is simply there.
 */
export function Enter(props: ComponentProps<"div">) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!;
    // Next keeps a page that was left, and runs this again when it comes back.
    if (el.dataset.motion && el.dataset.motion !== "wait") return void (el.dataset.motion = "done");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || el.getBoundingClientRect().top < innerHeight) return;
    el.dataset.motion = "wait";
    let timer = 0;
    const seen = new IntersectionObserver(([{ isIntersecting }]) => {
      if (!isIntersecting) return;
      seen.disconnect();
      el.dataset.motion = "go";
      timer = window.setTimeout(() => (el.dataset.motion = "done"), 3000);
    }, { rootMargin: "0px 0px -22%" });
    seen.observe(el);
    return () => {
      seen.disconnect();
      clearTimeout(timer);
    };
  }, []);
  return <div ref={box} {...props} />;
}
