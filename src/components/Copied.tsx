import { useState } from "react";

/** `copied` is undefined until someone tries. A browser may refuse, or have no clipboard at all. */
export function useCopy() {
  const [copied, setCopied] = useState<boolean>();
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return { copied, copy };
}

/** What came of it, inside a status region that is always there. */
export function Copied({ copied, text, done = "Copied." }: { copied: boolean | undefined; text: string; done?: string }) {
  if (copied === undefined) return null;
  if (copied) return done;
  return (
    <>
      This browser couldn’t copy it. Select it here and copy it yourself:{" "}
      <span className="font-semibold text-ink wrap-anywhere select-all">{text}</span>
    </>
  );
}
