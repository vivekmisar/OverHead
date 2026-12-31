import { useMemo, useState } from "react";
import { searchAircraft } from "../lib/aircraft.js";
import { metres } from "../lib/format.js";

const describe = (a) =>
  [a.airline ?? a.country, a.altitude === null ? null : metres(a.altitude)]
    .filter(Boolean)
    .join(", ");

export function SearchBox({ aircraft, onSelect }) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(0);

  const results = useMemo(
    () => (focused ? searchAircraft(aircraft, query) : []),
    [aircraft, query, focused]
  );
  const open = focused && query.trim() !== "";
  // New data can shorten the list under the highlighted row.
  const highlighted = Math.min(active, results.length - 1);

  function choose(result) {
    onSelect(result.icao24);
    setQuery("");
    setActive(0);
    document.activeElement?.blur(); // also hides the keyboard on phones
  }

  function onKeyDown(event) {
    if (event.key === "Escape") {
      // Clear the search first; only the next Escape closes the panel.
      if (query) event.nativeEvent.stopPropagation();
      setQuery("");
      return;
    }
    if (results.length === 0) return;

    if (event.key === "Enter") {
      choose(results[highlighted]);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault(); // keep the text cursor where it is
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((highlighted + step + results.length) % results.length);
    }
  }

  return (
    <div className="pointer-events-auto relative">
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute top-3 left-3.5 size-5 text-muted" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="6.5" />
        <path d="M16 16l4.5 4.5" />
      </svg>
      <input
        id="search"
        type="search"
        role="combobox"
        aria-label="Search by callsign or airline"
        aria-expanded={open}
        aria-controls="search-results"
        aria-autocomplete="list"
        aria-activedescendant={open && results.length ? `result-${highlighted}` : undefined}
        placeholder="Callsign or airline"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={onKeyDown}
        className="h-11 w-full rounded-full border border-line bg-paper pr-4 pl-10.5 text-base text-ink placeholder:text-muted hover:border-muted focus:border-ink focus:outline-none"
      />

      {open && (
        <div className="absolute inset-x-0 top-full z-10 mt-2 max-h-[60dvh] overflow-y-auto rounded-2xl border border-line bg-paper p-1.5">
          <ul id="search-results" role="listbox" aria-label="Matching aircraft">
            {results.map((result, i) => (
              <li
                key={result.icao24}
                id={`result-${i}`}
                role="option"
                aria-selected={i === highlighted}
                // Without this the box loses focus before the click lands.
                onMouseDown={(event) => event.preventDefault()}
                onPointerMove={() => setActive(i)}
                onClick={() => choose(result)}
                className="cursor-pointer rounded-xl px-3 py-2 aria-selected:bg-line/50"
              >
                <span className="block font-medium">
                  {result.callsign ?? result.icao24.toUpperCase()}
                </span>
                <span className="block truncate text-sm text-muted">
                  {describe(result)}
                </span>
              </li>
            ))}
          </ul>
          {results.length === 0 && (
            <p role="status" className="px-3 py-2 text-muted">
              No aircraft in the air matches “{query.trim()}”.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
