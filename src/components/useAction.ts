import { useState, useSyncExternalStore } from "react";
import { createAction } from "@/lib/client/action";

/** An action that keeps its place while the component renders. */
export function useAction() {
  const [action] = useState(createAction);
  const { state, message } = useSyncExternalStore(action.subscribe, action.get, action.get);
  const busy = state === "working" || state === "confirming";
  return { state, message, busy, start: action.start, reset: action.reset };
}
