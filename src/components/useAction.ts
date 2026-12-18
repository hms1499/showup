import { useEffect, useState, useSyncExternalStore } from "react";
import { createAction } from "@/lib/client/action";

/** An action that keeps its place while the component renders. */
export function useAction() {
  const [action] = useState(createAction);
  const { state, message } = useSyncExternalStore(action.subscribe, action.get, action.get);
  // Next keeps the page we leave. What is done there is over, so it can be started again on return.
  useEffect(() => () => void (action.get().state === "done" && action.reset()), [action]);
  const busy = state === "working" || state === "confirming";
  return { state, message, busy, start: action.start, reset: action.reset };
}
