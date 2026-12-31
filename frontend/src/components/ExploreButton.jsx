export function ExploreButton({ open, filterCount, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-label={
        filterCount ? `Filters and statistics, ${filterCount} on` : "Filters and statistics"
      }
      className="pointer-events-auto flex h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-line bg-paper px-3 text-ink transition-colors hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink lg:px-4"
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
        <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
        <circle cx="16" cy="7" r="2.5" />
        <circle cx="8" cy="17" r="2.5" />
      </svg>
      <span className="hidden lg:inline">Filters and statistics</span>
      {filterCount > 0 && (
        <span className="grid size-5 place-items-center rounded-full bg-ink text-xs font-semibold text-paper">
          {filterCount}
        </span>
      )}
    </button>
  );
}
