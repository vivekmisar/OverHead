// Pure functions over a list of aircraft: no network, no stored state.

// An unknown (null) value never matches a range filter.
function inRange(value, min, max) {
  if (min === undefined && max === undefined) return true;
  if (value === null) return false;

  return (
    (min === undefined || value >= min) &&
    (max === undefined || value <= max)
  );
}

export function filterAircraft(aircraft, filters) {
  const search = filters.search?.toLowerCase();
  const country = filters.country?.toLowerCase();

  return aircraft.filter(
    (a) =>
      (!search ||
        a.callsign?.toLowerCase().includes(search) ||
        a.icao24?.includes(search)) &&
      (!country || a.originCountry?.toLowerCase() === country) &&
      (filters.onGround === undefined || a.onGround === filters.onGround) &&
      inRange(
        a.barometricAltitudeMeters,
        filters.minAltitude,
        filters.maxAltitude
      ) &&
      inRange(a.velocityMetersPerSecond, filters.minSpeed, filters.maxSpeed)
  );
}

// Older positions are too far from the truth to draw.
const MAX_POSITION_AGE_SECONDS = 600;

export const POSITION_FIELDS = [
  "icao24",
  "callsign",
  "longitude",
  "latitude",
  "altitudeMeters",
  "speedMetersPerSecond",
  "trackDegrees",
  "positionAgeSeconds",
  "country",
];

// Airborne aircraft as plain arrays in POSITION_FIELDS order. Leaving out
// the repeated field names makes the list far smaller for phones.
export function toPositionRows(aircraft, snapshotTime) {
  const rows = [];

  for (const a of aircraft) {
    if (a.onGround !== false) continue;
    if (a.latitude === null || a.longitude === null) continue;
    if (a.timePosition === null) continue;

    const age = Math.max(0, snapshotTime - a.timePosition);
    if (age > MAX_POSITION_AGE_SECONDS) continue;

    rows.push([
      a.icao24,
      a.callsign,
      a.longitude,
      a.latitude,
      a.barometricAltitudeMeters ?? a.geometricAltitudeMeters,
      a.velocityMetersPerSecond,
      a.trueTrackDegrees,
      age,
      a.originCountry,
    ]);
  }

  return rows;
}

// Average and highest value of one field, ignoring aircraft without it.
function summarize(aircraft, field) {
  const known = aircraft.filter((a) => a[field] !== null);

  if (known.length === 0) return { average: null, max: null };

  const total = known.reduce((sum, a) => sum + a[field], 0);
  const top = known.reduce((best, a) => (a[field] > best[field] ? a : best));

  return {
    average: Math.round(total / known.length),
    max: { value: top[field], icao24: top.icao24, callsign: top.callsign },
  };
}

function countByCountry(aircraft) {
  const counts = new Map();

  for (const { originCountry } of aircraft) {
    const country = originCountry ?? "Unknown";
    counts.set(country, (counts.get(country) ?? 0) + 1);
  }

  return [...counts]
    .map(([country, count]) => ({ country, count }))
    .sort((a, b) => b.count - a.count);
}

export function computeStats(aircraft) {
  // Parked aircraft would drag the averages down, so use airborne ones only.
  const airborne = aircraft.filter((a) => a.onGround === false);

  return {
    total: aircraft.length,
    airborne: airborne.length,
    onGround: aircraft.filter((a) => a.onGround === true).length,
    altitudeMeters: summarize(airborne, "barometricAltitudeMeters"),
    speedMetersPerSecond: summarize(airborne, "velocityMetersPerSecond"),
    countries: countByCountry(aircraft),
  };
}
