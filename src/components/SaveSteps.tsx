import type { ReactNode } from "react";
import { StepMark } from "./Steps";

/** What saving a spot takes from someone new. With `funding` they have an account, and are adding USDC to it. */
export function SaveSteps({ money, funding }: { money: string; funding?: ReactNode }) {
  const now = funding ? 1 : 0;
  const steps = [
    ["Create your account", "Your device asks for its screen lock. There’s no password."],
    [`Add ${money} USDC`, "Testnet USDC, from your own Stellar wallet."],
    [`Put down ${money}`, "Your device asks once more. Then the spot is yours."],
  ];
  return (
    <ol aria-label="Steps to save your spot" className="flex flex-col gap-3.5">
      {steps.map(([name, text], i) => (
        <li key={name} aria-current={i === now ? "step" : undefined} className="flex gap-3">
          <StepMark state={i < now ? "done" : i === now ? "now" : "later"} number={i + 1} />
          <div className="min-w-0 flex-1 pt-0.75">
            {i === 1 && funding ? funding : (
              <>
                <p className="font-semibold">{name}{i < now && <span className="sr-only">, done</span>}</p>
                {i >= now && <p className="text-sm text-soft">{text}</p>}
              </>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
