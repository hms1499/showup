"use client";

import { type ComponentProps, useEffect, useRef, useState } from "react";

/** A list that may pass by sideways. The keyboard stops at it only while there is something to scroll. */
export function SideScroll(props: ComponentProps<"ul">) {
  const list = useRef<HTMLUListElement>(null);
  const [scrolls, setScrolls] = useState(true);
  useEffect(() => {
    const measure = new ResizeObserver(([{ target }]) => setScrolls(target.scrollWidth > target.clientWidth));
    measure.observe(list.current!);
    return () => measure.disconnect();
  }, []);
  return <ul ref={list} tabIndex={scrolls ? 0 : undefined} {...props} />;
}
