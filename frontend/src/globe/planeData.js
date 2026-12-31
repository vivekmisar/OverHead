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

// New data usually shows a plane a kilometre or two from where we guessed.
// Up close that is hundreds of pixels, so it eases over slowly.
const CORRECTION_SECONDS = 30;

// How much of the correction is left, from 1 down to 0.
export function correctionLeft(seconds) {
  const t = Math.min(Math.max(seconds / CORRECTION_SECONDS, 0), 1);
  return 1 - t * t * (3 - 2 * t);
}

export function positionAt(plane, now) {
  const elapsed = Math.min(Math.max(now - plane.seenAt, 0), MAX_GLIDE_SECONDS);
  const position = moveAlong(
    plane.start,
    plane.heading,
    plane.angularSpeed * elapsed
  );

  const left = correctionLeft(now - plane.updatedAt);
  if (left === 0) return position;
  const eased = position.map((value, i) => value + plane.correction[i] * left);
  const length = Math.hypot(...eased);
  return eased.map((value) => value / length);
}

// Turns aircraft into planes the globe can draw. `previous` is the last
// result, used to work out how far each plane's guessed position was from its
// real one, so it can ease over instead of jumping.
export function buildPlanes(aircraft, previous, now) {
  const planes = new Map();

  for (const { icao24, longitude, latitude, speed, track, seenAt } of aircraft) {
    const plane = {
      start: toVector(latitude, longitude),
      heading: toHeading(latitude, longitude, track ?? 0),
      // Without a known direction, stay put rather than drift north.
      angularSpeed: track === null ? 0 : (speed ?? 0) / EARTH_RADIUS_METERS,
      seenAt,
      updatedAt: now,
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
