import { getAircraftTrack } from "./openskyService.js";

// Each track costs 4 credits from a separate 4,000-a-day allowance.
const TRACK_TTL_MS = 5 * 60_000;

// icao24 -> { promise, expiresAt }
const cache = new Map();

export function getCachedTrack(icao24) {
  const now = Date.now();

  // Drop expired entries so the cache can't grow forever.
  for (const [key, entry] of cache) {
    if (entry.expiresAt <= now) cache.delete(key);
  }

  const cached = cache.get(icao24);
  if (cached) return cached.promise;

  // Storing the promise, not the result, means simultaneous
  // requests for one aircraft share a single OpenSky call.
  const entry = {
    promise: getAircraftTrack(icao24),
    expiresAt: now + TRACK_TTL_MS,
  };
  cache.set(icao24, entry);

  // Don't remember failures: the next request should try again.
  entry.promise.catch(() => {
    if (cache.get(icao24) === entry) cache.delete(icao24);
  });

  return entry.promise;
}
