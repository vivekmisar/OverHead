import { HttpError } from "../errors/HttpError.js";
import { UpstreamError } from "../errors/UpstreamError.js";
import {
  computeStats,
  filterAircraft,
  POSITION_FIELDS,
  toPositionRows,
} from "../services/aircraftQueries.js";
import { getSnapshot } from "../services/aircraftStore.js";
import { getCachedTrack } from "../services/trackCache.js";
import {
  aircraftFiltersSchema,
  icao24Schema,
  validate,
} from "../validation/aircraftSchemas.js";

function requireSnapshot() {
  const snapshot = getSnapshot();

  if (!snapshot) {
    throw new UpstreamError("No aircraft data has been loaded yet.", {
      status: 503,
    });
  }

  return snapshot;
}

function requireAircraft(snapshot, icao24) {
  const aircraft = snapshot.aircraft.find((a) => a.icao24 === icao24);

  if (!aircraft) {
    throw new HttpError(404, "Aircraft is not currently being tracked");
  }

  return aircraft;
}

// GET /api/aircraft
export function listAircraft(req, res) {
  const filters = validate(aircraftFiltersSchema, req.query);
  const { aircraft, count: total, ...meta } = requireSnapshot();
  const matches = filterAircraft(aircraft, filters);

  res.json({ ...meta, total, count: matches.length, aircraft: matches });
}

// GET /api/aircraft/positions
export function listPositions(req, res) {
  const snapshot = requireSnapshot();
  const { queriedAt, ageSeconds, stale, nextUpdateSeconds } = snapshot;
  const rows = toPositionRows(snapshot.aircraft, snapshot.time);

  res.json({
    queriedAt,
    ageSeconds,
    stale,
    nextUpdateSeconds,
    count: rows.length,
    fields: POSITION_FIELDS,
    rows,
  });
}

// GET /api/aircraft/:icao24
export function getAircraft(req, res) {
  const icao24 = validate(icao24Schema, req.params.icao24);
  const snapshot = requireSnapshot();
  const { queriedAt, ageSeconds, stale } = snapshot;

  res.json({
    queriedAt,
    ageSeconds,
    stale,
    aircraft: requireAircraft(snapshot, icao24),
  });
}

// GET /api/aircraft/:icao24/track
export async function getTrack(req, res) {
  const icao24 = validate(icao24Schema, req.params.icao24);

  // Only look up aircraft we track, so random codes can't burn credits.
  requireAircraft(requireSnapshot(), icao24);

  const track = await getCachedTrack(icao24);

  if (!track) {
    throw new HttpError(404, "No flight path is available for this aircraft");
  }

  res.json(track);
}

// GET /api/stats
export function getStats(req, res) {
  const { region, queriedAt, ageSeconds, stale, aircraft } = requireSnapshot();

  res.json({ region, queriedAt, ageSeconds, stale, ...computeStats(aircraft) });
}
