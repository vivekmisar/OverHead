import assert from "node:assert/strict";
import { it } from "node:test";
import { PerspectiveCamera } from "three";
import { toLatLon, toVector } from "../lib/geo.js";
import { groundAt, groundPerPixel } from "./view.js";

const size = { width: 800, height: 600 };

function cameraOver(latitude, longitude, height) {
  const camera = new PerspectiveCamera(32, 800 / 600, height * 0.2, 20);
  camera.position
    .set(...toVector(latitude, longitude))
    .multiplyScalar(1 + height);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return camera;
}

it("finds the ground under the pointer, even very close up", () => {
  for (const height of [3, 0.1, 0.0012]) {
    const ground = groundAt(cameraOver(28, 77, height), size, 400, 300);
    const [latitude, longitude] = toLatLon(ground);
    assert.ok(Math.abs(latitude - 28) < 1e-6);
    assert.ok(Math.abs(longitude - 77) < 1e-6);
  }
});

it("measures the ground one pixel covers", () => {
  const camera = cameraOver(0, 0, 0.0012);
  const [, longitude] = toLatLon(groundAt(camera, size, 500, 300));
  const expected = 100 * groundPerPixel(camera, size);

  assert.ok(Math.abs((longitude * Math.PI) / 180 / expected - 1) < 0.01);
});

it("returns nothing for the sky", () => {
  assert.equal(groundAt(cameraOver(0, 0, 3), size, 0, 0), null);
});
