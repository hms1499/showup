import { Chair } from "./Room";

/** Your chair. The same drawing as `icon.svg`. */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-1.5 text-[1.3125rem] font-bold tracking-tight">
      <Chair state="marked" className="-ml-1.5 size-9" />
      ShowUp
    </span>
  );
}
