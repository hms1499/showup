import { TEXT_ACTION } from "./ui";

/** The second way in, as a quiet link under the main button. */
export function AccountChoice({ returning, busy, onOther }: { returning: boolean; busy: boolean; onOther: () => void }) {
  return (
    <button type="button" className={`${TEXT_ACTION} self-start`} onClick={onOther} disabled={busy}>
      {returning ? "New here? Make an account instead" : "Already have an account? Sign in instead"}
    </button>
  );
}
