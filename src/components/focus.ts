import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

/**
 * The button that did something is often gone once it is done. This wraps the
 * doing, and when `state` then changes takes the keyboard to the element with
 * this id. Someone who has moved on in the meantime isn't called back.
 */
export function useFollow(id: string, state: unknown) {
  const acted = useRef(false);
  useEffect(() => {
    if (!acted.current) return;
    acted.current = false;
    const outcome = document.getElementById(id);
    if (!outcome || document.activeElement !== document.body) return;
    outcome.focus({ preventScroll: true });
    // What was above it may be gone, and the page would end up past it.
    if (outcome.getBoundingClientRect().top < 0) outcome.scrollIntoView();
  }, [id, state]);

  return async (act: () => Promise<boolean>): Promise<boolean> => {
    acted.current = true;
    const done = await act();
    if (!done) acted.current = false;
    return done;
  };
}

/** A question that takes the place of the button that raised it. The keyboard goes along, there and back. */
export function useQuestion() {
  const [asking, setAsking] = useState(false);
  const question = useRef<HTMLParagraphElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const turn = (to: boolean) => {
    flushSync(() => setAsking(to));
    (to ? question : opener).current?.focus();
  };
  return { asking, question, opener, ask: () => turn(true), keep: () => turn(false) };
}
