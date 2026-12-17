/** A seat with someone in it. The same drawing as `icon.svg`. */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-xl font-bold tracking-tight">
      <svg aria-hidden viewBox="0 0 32 32" className="size-8">
        <path fill="#ffb61a" d="M2 13C2 6.4 6.4 2 13 2h6c6.600 0 11 4.400 11 11v13a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z" />
        <path fill="none" stroke="#151a45" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" d="m9.500 16.500 4.500 4.500 8.500-9.500" />
      </svg>
      ShowUp
    </span>
  );
}
