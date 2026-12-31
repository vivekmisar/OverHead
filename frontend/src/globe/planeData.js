import {
  EARTH_RADIUS_METERS,
  moveAlong,
  toHeading,
  toVector,
} from "../lib/geo.js";

// Stop guessing a plane's position after this long without a real one.
export const MAX_GLIDE_SECONDS = 900;

// Above this altitude every plane gets the "high" colour.
const HIGH_ALTITUDE_METERS = 12_000;

// A bigger jump than this (about 300 km) isn't worth smoothing over.
const MAX_CORRECTION = 0.05;

const startedAt = Date.now();

// Seconds since the page loaded. Small numbers keep full precision on the GPU.
export function clockSeconds() {
  return (Date.now() - startedAt) / 1000;
}

function positionAt(plane, now) {
  const elapsed = Math.min(Math.max(now - plane.seenAt, 0), MAX_GLIDE_SECONDS);
  return moveAlong(plane.start, plane.heading, plane.angularSpeed * elapsed);
}

// Turns API rows into planes. `previous` is the last result, used to work out
// how far each plane's guessed position was from its real one, so it can ease
// over instead of jumping.
export function buildPlanes({ rows, ageSeconds, receivedAt }, previous, now) {
  const planes = new Map();

  for (const row of rows) {
    const [icao24, , longitude, latitude, altitude, speed, track, age] = row;

    const plane = {
      start: toVector(latitude, longitude),
      heading: toHeading(latitude, longitude, track ?? 0),
      // Without a known direction, stay put rather than drift north.
      angularSpeed: track === null ? 0 : (speed ?? 0) / EARTH_RADIUS_METERS,
      seenAt: receivedAt - ageSeconds - age,
      altitude: Math.min(Math.max((altitude ?? 0) / HIGH_ALTITUDE_METERS, 0), 1),
      correction: [0, 0, 0],
    };

    const old = previous?.get(icao24);
    if (old) {
      const before = positionAt(old, now);
      const after = positionAt(plane, now);
      const correction = before.map((value, i) => value - after[i]);
      if (Math.hypot(...correction) < MAX_CORRECTION) {
        plane.correction = correction;
      }
    }

    planes.set(icao24, plane);
  }

  return planes;
}
