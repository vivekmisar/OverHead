import { useMemo } from "react";
import {
  ALTITUDE_BANDS,
  countBy,
  countFilters,
  NO_FILTERS,
  SPEED_BANDS,
  summarize,
} from "../lib/aircraft.js";
import { count, kmPerHour, metres } from "../lib/format.js";
import { Figure } from "./Figure.jsx";
import { SidePanel } from "./SidePanel.jsx";

const TOP = 5;

function Filter({ id, label, any, value, options, onChange }) {
  return (
    <div className="flex items-center gap-3">
      <label htmlFor={id} className="w-16 shrink-0 text-sm text-muted">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 min-w-0 flex-1 cursor-pointer rounded-lg border border-line bg-paper px-2.5 text-base text-ink hover:border-muted focus-visible:outline-2 focus-visible:outline-ink"
      >
        <option value="">{any}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

const bandOptions = (bands) =>
  Object.entries(bands).map(([value, { label }]) => ({ value, label }));

// Every name in the data, A to Z. Keeps the chosen one even if its last
// aircraft has just landed, so the menu never goes blank.
function nameOptions(aircraft, field, chosen) {
  const groups = countBy(aircraft, field);
  if (chosen && !groups.some((g) => g.name === chosen)) {
    groups.push({ name: chosen, count: 0 });
  }

  return groups
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((g) => ({ value: g.name, label: `${g.name} (${count(g.count)})` }));
}

// Each bar is a button that filters by that name.
function Ranking({ title, groups, onPick }) {
  const top = groups.slice(0, TOP);

  return (
    <div className="mt-5 border-t border-line pt-5">
      <h3 className="mb-1.5 text-sm text-muted">{title}</h3>
      <ol>
        {top.map(({ name, count: size }) => (
          <li key={name}>
            <button
              type="button"
              onClick={() => onPick(name)}
              title={`Show only ${name}`}
              className="group -mx-2 block w-[calc(100%+1rem)] cursor-pointer rounded-lg px-2 py-1.5 text-left hover:bg-line/40 focus-visible:outline-2 focus-visible:outline-ink"
            >
              <span className="flex justify-between gap-3">
                <span className="truncate">{name}</span>
                <span className="tabular-nums">{count(size)}</span>
              </span>
              <span
                className="mt-1 block h-1.5 rounded-r-sm bg-accent"
                style={{ width: `max(2px, ${(size / top[0].count) * 100}%)` }}
              />
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Record({ label, aircraft, value, onSelect }) {
  if (!aircraft) return null;

  return (
    <button
      type="button"
      onClick={() => onSelect(aircraft.icao24)}
      className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] cursor-pointer items-center justify-between gap-3 rounded-lg px-2 text-left hover:bg-line/40 focus-visible:outline-2 focus-visible:outline-ink"
    >
      <span>
        {label}: {aircraft.callsign ?? aircraft.icao24.toUpperCase()}
      </span>
      <span className="tabular-nums">{value}</span>
    </button>
  );
}

export function ExplorePanel({
  open,
  all,
  matching,
  filters,
  onFilter,
  onSelect,
  onClose,
}) {
  const stats = useMemo(() => summarize(matching), [matching]);
  const set = (name) => (value) => onFilter({ ...filters, [name]: value });

  return (
    <SidePanel open={open} label="Filters and statistics" onClose={onClose}>
      <h2 className="pr-10 text-xl font-semibold tracking-tight">
        Filters and statistics
      </h2>

      <div className="mt-4 space-y-2">
        <Filter
          id="filter-country"
          label="Country"
          any="Any country"
          value={filters.country}
          options={nameOptions(all, "country", filters.country)}
          onChange={set("country")}
        />
        <Filter
          id="filter-airline"
          label="Airline"
          any="Any airline"
          value={filters.airline}
          options={nameOptions(all, "airline", filters.airline)}
          onChange={set("airline")}
        />
        <Filter
          id="filter-altitude"
          label="Altitude"
          any="Any altitude"
          value={filters.altitude}
          options={bandOptions(ALTITUDE_BANDS)}
          onChange={set("altitude")}
        />
        <Filter
          id="filter-speed"
          label="Speed"
          any="Any speed"
          value={filters.speed}
          options={bandOptions(SPEED_BANDS)}
          onChange={set("speed")}
        />
      </div>

      <div className="mt-5 flex items-end justify-between gap-3 border-t border-line pt-5">
        <p role="status">
          <span className="block text-4xl font-medium tracking-tight tabular-nums">
            {count(matching.length)}
          </span>
          {countFilters(filters) > 0
            ? `of ${count(all.length)} aircraft match`
            : "aircraft in the air"}
        </p>
        {countFilters(filters) > 0 && (
          <button
            type="button"
            onClick={() => onFilter(NO_FILTERS)}
            className="h-11 shrink-0 cursor-pointer rounded-full border border-line px-4 hover:border-ink focus-visible:outline-2 focus-visible:outline-ink"
          >
            Clear filters
          </button>
        )}
      </div>

      {matching.length > 0 && (
        <>
          <dl className="mt-5 grid grid-cols-2 gap-x-6">
            <Figure
              label="Average altitude"
              value={stats.averageAltitude === null ? null : metres(stats.averageAltitude)}
            />
            <Figure
              label="Average speed"
              value={stats.averageSpeed === null ? null : kmPerHour(stats.averageSpeed)}
            />
          </dl>

          <div className="mt-3">
            <Record
              label="Highest"
              aircraft={stats.highest}
              value={stats.highest && metres(stats.highest.altitude)}
              onSelect={onSelect}
            />
            <Record
              label="Fastest"
              aircraft={stats.fastest}
              value={stats.fastest && kmPerHour(stats.fastest.speed)}
              onSelect={onSelect}
            />
          </div>

          {!filters.country && stats.countries.length > 0 && (
            <Ranking
              title="Most aircraft by country of registration"
              groups={stats.countries}
              onPick={set("country")}
            />
          )}
          {!filters.airline && stats.airlines.length > 0 && (
            <Ranking
              title="Most aircraft by airline"
              groups={stats.airlines}
              onPick={set("airline")}
            />
          )}
        </>
      )}
    </SidePanel>
  );
}
