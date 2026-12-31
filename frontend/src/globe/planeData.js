import {
  EARTH_RADIUS_METERS,
  moveAlong,
  toHeading,
  toVector,
} from "../lib/geo.js";

// Stop guessing a plane's position after this long without a real one.
export const MAX_GLIDE_SECONDS = 900;

// A bigger jump than this (about 300 km) isn't worth smoothing over.
const MAX_CORRECTION = 0.05;

export function positionAt(plane, now) {
  const elapsed = Math.min(Math.max(now - plane.seenAt, 0), MAX_GLIDE_SECONDS);
  return moveAlong(plane.start, plane.heading, plane.angularSpeed * elapsed);
}

// Turns aircraft into planes the globe can draw. `previous` is the last result, used to work out
// how far each plane's guessed position was from its real one, so it can ease
// over instead of jumping.
export function buildPlanes(aircraft, previous, now) {
  const planes = new Map();

  for (const { icao24, longitude, latitude, speed, track, seenAt } of aircraft) {
    const plane = {
      start: toVector(latitude, longitude),
      heading: toHeading(latitude, longitude, track ?? 0),
      // Without a known direction, stay put rather than drift north.
      angularSpeed: track === null ? 0 : (speed ?? 0) / EARTH_RADIUS_METERS,
      seenAt,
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
