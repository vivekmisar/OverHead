import assert from "node:assert/strict";
import { it } from "node:test";
import { PerspectiveCamera } from "three";
import { pickPlane } from "./pickPlane.js";
import { buildPlanes } from "./planeData.js";

const size = { width: 800, height: 800 };
const at = (icao24, longitude) => ({
  icao24,
  longitude,
  latitude: 0,
  speed: 0,
  track: 0,
  seenAt: 0,
});

// Looks straight at latitude 0, longitude 0.
const camera = new PerspectiveCamera(32, 1, 0.01, 20);
camera.position.set(4, 0, 0);
camera.lookAt(0, 0, 0);
camera.updateMatrixWorld();

const planes = buildPlanes(
  [at("middle", 0), at("east", 20), at("behind", 180)],
  null,
  0
);
const pick = (x, y) => pickPlane(planes, 0, camera, size, x, y, 12);

it("picks the nearest visible plane, never one behind the globe", () => {
  assert.equal(pick(400, 400), "middle");
  assert.equal(pick(408, 400), "middle");
  planes.delete("middle");
  assert.equal(pick(400, 400), null);
});

it("finds planes to the east on the right", () => {
  const found = [];
  for (let x = 0; x < 800; x += 5) if (pick(x, 400)) found.push(x);

  assert.ok(found.length > 0);
  assert.ok(found.every((x) => x > 400));
});

it("still works when the globe has been moved aside", () => {
  camera.setViewOffset(800, 800, -200, 0, 800, 800);
  const found = [];
  for (let x = 0; x < 800; x += 5) if (pick(x, 400)) found.push(x);

  assert.ok(found.every((x) => x > 600));
  assert.ok(found.length > 0);
});
