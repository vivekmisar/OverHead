import assert from "node:assert/strict";
import { it } from "node:test";
import { toLatLon } from "../lib/geo.js";
import {
  createDetail,
  dotDiameter,
  indexCoastline,
  levelsNeeded,
} from "./landDetail.js";

// Square islands: one at 10 to 20 degrees, one ending at the map's edge.
const square = (west, south, side) =>
  [west, south, side, 0, 0, side, -side, 0].map((degrees) => degrees * 100);
const crossingsAt = indexCoastline([square(10, 10, 10), square(170, 10, 10)]);

function dots(latitude, longitude, radius, levels) {
  const { positions, births } = createDetail(
    crossingsAt, latitude, longitude, radius, levels
  );
  return births.map((birth, i) => ({
    birth,
    at: toLatLon(positions.slice(i * 3, i * 3 + 3)),
  }));
}
const key = ({ at }) => at.map((value) => value.toFixed(6)).join();

it("finds where a line of latitude crosses the coast", () => {
  assert.deepEqual(crossingsAt(15), [10, 20, 170, 180]);
  assert.deepEqual(crossingsAt(5), []);
});

it("only puts dots on land, near the view", () => {
  const found = dots(15, 10, 2, 3);

  assert.ok(found.length > 0);
  for (const { at } of found) {
    assert.ok(at[0] >= 13 && at[0] <= 17);
    assert.ok(at[1] >= 10 && at[1] <= 12.2);
  }
});

it("keeps every dot in place when a finer level is added", () => {
  const coarse = dots(15, 15, 2, 2);
  const fine = new Map(dots(15, 15, 2, 3).map((dot) => [key(dot), dot.birth]));

  assert.ok(fine.size > coarse.length * 3);
  for (const dot of coarse) assert.equal(fine.get(key(dot)), dot.birth);
});

it("draws land across the edge of the map", () => {
  assert.ok(dots(15, -179.5, 2, 2).length > 0);
});

it("adds levels and shrinks dots while zooming in", () => {
  assert.equal(levelsNeeded(-2), 0);
  assert.equal(levelsNeeded(0.5), 1);

  const sizes = [1e-3, 1e-4, 1e-5, 1e-6].map(dotDiameter);
  assert.deepEqual(sizes, [...sizes].sort((a, b) => b - a));
  assert.ok(sizes.at(-1) >= 2);
});
