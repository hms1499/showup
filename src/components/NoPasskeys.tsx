import { Copy } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Button, Notice } from "./ui";

/** False only where a browser has no passkeys at all. The server can't know, so it says true. */
export function usePasskeys(): boolean {
  return useSyncExternalStore(() => () => {}, () => typeof PublicKeyCredential !== "undefined", () => true);
}

/** Takes the place of what would need a passkey. `what` is what this browser can't do. */
export function NoPasskeys({ what }: { what: string }) {
  return (
    <Notice tone="problem">
      This browser can’t {what}. Copy the link and open it in Safari or Chrome.
      <Button
        look="soft"
        size="medium"
        icon={Copy}
        className="mt-3"
        onClick={() => void navigator.clipboard?.writeText(location.href)}
      >
        Copy the link
      </Button>
    </Notice>
  );
}
