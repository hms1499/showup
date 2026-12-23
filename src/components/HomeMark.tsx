"use client";

import { usePathname } from "next/navigation";

/**
 * In the document only on the home page, for the `home:` styles of the header and footer around it.
 * They don't read the path themselves: on an event's page that suspends, and would mount them twice.
 */
export function HomeMark() {
  return usePathname() === "/" ? <span hidden data-home /> : null;
}
