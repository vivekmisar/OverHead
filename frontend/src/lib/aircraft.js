import { airlineName } from "./airlines.js";

export const NO_FILTERS = { country: "", airline: "", altitude: "", speed: "" };

// Altitudes are in metres and speeds in metres per second.
export const ALTITUDE_BANDS = {
  low: { label: "Below 3,000 m", max: 3000 },
  middle: { label: "3,000 to 9,000 m", min: 3000, max: 9000 },
  high: { label: "Above 9,000 m", min: 9000 },
};

export const SPEED_BANDS = {
  slow: { label: "Below 400 km/h", max: 400 / 3.6 },
  middle: { label: "400 to 800 km/h", min: 400 / 3.6, max: 800 / 3.6 },
  fast: { label: "Above 800 km/h", min: 800 / 3.6 },
};

// Beyond these, a reading is a faulty transmission rather than a record.
const HIGHEST_BELIEVABLE = 15_600;
const FASTEST_BELIEVABLE = 360;

// Names the values in each API row, in the order the API lists its fields.
export function readAircraft({ rows, ageSeconds }, receivedAt) {
  return rows.map(
    ([icao24, callsign, longitude, latitude, altitude, speed, track, age, country]) => ({
      icao24,
      callsign,
      longitude,
      latitude,
      altitude,
      speed,
      track,
      country,
      airline: airlineName(callsign),
      seenAt: receivedAt - ageSeconds - age,
    })
  );
}

function inBand(value, band) {
  if (!band) return true;
  if (value === null) return false;
  return value >= (band.min ?? -Infinity) && value < (band.max ?? Infinity);
}

export const countFilters = (filters) =>
  Object.values(filters).filter(Boolean).length;

export function filterAircraft(aircraft, filters) {
  if (countFilters(filters) === 0) return aircraft;

  return aircraft.filter(
    (a) =>
      (!filters.country || a.country === filters.country) &&
      (!filters.airline || a.airline === filters.airline) &&
      inBand(a.altitude, ALTITUDE_BANDS[filters.altitude]) &&
      inBand(a.speed, SPEED_BANDS[filters.speed])
  );
}

// Lower is better; null means no match.
function searchRank(aircraft, compact, words) {
  const callsign = aircraft.callsign?.toLowerCase() ?? "";
  const airline = aircraft.airline?.toLowerCase() ?? "";

  if (callsign === compact || aircraft.icao24 === compact) return 0;
  if (callsign.startsWith(compact)) return 1;
  if (airline.startsWith(words)) return 2;
  if (airline.includes(` ${words}`)) return 3;
  if (callsign.includes(compact)) return 4;
  if (aircraft.icao24.startsWith(compact)) return 5;
  return null;
}

export function searchAircraft(aircraft, query, limit = 6) {
  const words = query.trim().toLowerCase();
  const compact = words.replace(/[\s-]/g, ""); // so "AIC 101" finds AIC101
  if (!compact) return [];

  return aircraft
    .map((a) => ({ a, rank: searchRank(a, compact, words) }))
    .filter(({ rank }) => rank !== null)
    .sort(
      (x, y) =>
        x.rank - y.rank ||
        (x.a.callsign ?? "").localeCompare(y.a.callsign ?? "", "en", {
          numeric: true,
        })
    )
    .slice(0, limit)
    .map(({ a }) => a);
}

// How many aircraft share each country or airline, largest group first.
export function countBy(aircraft, field) {
  const counts = new Map();
  for (const { [field]: name } of aircraft) {
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }

  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

function measure(aircraft, field, limit) {
  let total = 0;
  let count = 0;
  let top = null;

  for (const a of aircraft) {
    const value = a[field];
    if (value === null || value > limit) continue;
    total += value;
    count += 1;
    if (!top || value > top[field]) top = a;
  }

  return { average: count ? total / count : null, top };
}

export function summarize(aircraft) {
  const altitude = measure(aircraft, "altitude", HIGHEST_BELIEVABLE);
  const speed = measure(aircraft, "speed", FASTEST_BELIEVABLE);

  return {
    averageAltitude: altitude.average,
    averageSpeed: speed.average,
    highest: altitude.top,
    fastest: speed.top,
    countries: countBy(aircraft, "country"),
    airlines: countBy(aircraft, "airline"),
  };
}
