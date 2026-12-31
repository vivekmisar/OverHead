import assert from "node:assert/strict";
import { it } from "node:test";
import { buildPlanes } from "../globe/planeData.js";
import {
  curvePath,
  EARTH_RADIUS_METERS,
  moveAlong,
  pathLengthMeters,
  sunDirection,
  toHeading,
  toVector,
} from "./geo.js";

function close(actual, expected, tolerance = 1e-9) {
  actual.forEach((value, i) =>
    assert.ok(Math.abs(value - expected[i]) <= tolerance, `${actual} is not ${expected}`)
  );
}

it("puts the poles and equator in the right places", () => {
  close(toVector(0, 0), [1, 0, 0]);
  close(toVector(90, 0), [0, 1, 0]);
  close(toVector(0, 90), [0, 0, -1]);
});

it("moves planes the way they are heading", () => {
  const quarter = Math.PI / 2;

  // From the equator: north reaches the pole, east reaches longitude 90.
  close(moveAlong(toVector(0, 0), toHeading(0, 0, 0), quarter), [0, 1, 0]);
  close(moveAlong(toVector(0, 0), toHeading(0, 0, 90), quarter), toVector(0, 90));

  // One degree south from Delhi.
  close(
    moveAlong(toVector(28.6, 77.2), toHeading(28.6, 77.2, 180), Math.PI / 180),
    toVector(27.6, 77.2)
  );
});

it("places the sun by season and time of day", () => {
  const tolerance = 0.03;
  close(sunDirection(new Date("2026-06-21T12:00:00Z")), toVector(23.4, 0), tolerance);
  close(sunDirection(new Date("2026-12-21T12:00:00Z")), toVector(-23.4, 0), tolerance);
  // Noon in India is about 06:30 UTC.
  close(sunDirection(new Date("2026-03-20T06:30:00Z")), toVector(0, 82.5), 0.06);
});

const row = (lon, speed, track, age = 0) => ["80aaaa", "AIC1", lon, 0, 6000, speed, track, age];
const update = (rows, receivedAt) => ({ rows, ageSeconds: 0, receivedAt });

it("eases a plane from its guessed position to its real one", () => {
  const first = buildPlanes(update([row(0, 250, 90)], 0), null, 0);
  assert.deepEqual(first.get("80aaaa").correction, [0, 0, 0]);

  // It was guessed to have flown 25 km east, but hasn't moved.
  const second = buildPlanes(update([row(0, 250, 90)], 100), first, 100);
  close(
    second.get("80aaaa").correction,
    [0, 0, -(250 * 100) / EARTH_RADIUS_METERS],
    1e-4
  );
});

it("doesn't slide planes across the world or move ones without a direction", () => {
  const first = buildPlanes(update([row(0, 250, 90)], 0), null, 0);
  const second = buildPlanes(update([row(90, 250, null)], 10), first, 10);

  assert.deepEqual(second.get("80aaaa").correction, [0, 0, 0]);
  assert.equal(second.get("80aaaa").angularSpeed, 0);
});

it("curves paths along the globe instead of through it", () => {
  const points = [toVector(0, 0), toVector(0, 90)];
  const curve = curvePath(points);

  assert.ok(curve.length > 70);
  curve.forEach((p) => assert.ok(Math.abs(Math.hypot(...p) - 1) < 1e-9));
  close(curve.at(-1), points[1]);
  close(curve[Math.round((curve.length - 1) / 2)], toVector(0, 45), 0.02);
});

it("measures distance and copes with repeated points", () => {
  const delhi = toVector(28.56, 77.1);
  const mumbai = toVector(19.09, 72.87);

  const km = pathLengthMeters([delhi, delhi, mumbai]) / 1000;
  assert.ok(km > 1120 && km < 1160, `${km} km`);
  assert.ok(curvePath([delhi, delhi, mumbai]).flat().every(Number.isFinite));
});
