import { Check, Copy } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Copied, useCopy } from "./Copied";
import { Button, Notice } from "./ui";

/** False only where a browser has no passkeys at all. The server can't know, so it says true. */
export function usePasskeys(): boolean {
  return useSyncExternalStore(() => () => {}, () => typeof PublicKeyCredential !== "undefined", () => true);
}

/** Takes the place of what would need a passkey. `what` is what this browser can't do. */
export function NoPasskeys({ what }: { what: string }) {
  const { copied, copy } = useCopy();
  return (
    <Notice tone="problem">
      This browser can’t {what}. Copy the link and open it in Safari or Chrome.
      <Button
        look="soft"
        size="medium"
        icon={copied ? Check : Copy}
        className="mt-3"
        onClick={() => void copy(location.href)}
      >
        Copy the link
      </Button>
      <p role="status" className="mt-2 text-sm empty:sr-only">
        <Copied copied={copied} text={copied === false ? location.href : ""} />
      </p>
    </Notice>
  );
}
