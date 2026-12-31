import assert from "node:assert/strict";
import { it } from "node:test";
import { airlineName } from "./airlines.js";
import { climb, direction, duration, feet, kmPerHour, metres } from "./format.js";

it("formats figures", () => {
  assert.equal(metres(10668.4), "10,668 m");
  assert.equal(feet(10668), "35,000 ft");
  assert.equal(kmPerHour(250), "900 km/h");
  assert.equal(duration(20), "1 min");
  assert.equal(duration(5100), "1 h 25 min");
});

it("names directions, wrapping around north", () => {
  assert.equal(direction(0), "North");
  assert.equal(direction(359), "North");
  assert.equal(direction(135), "South-east");
});

it("ignores tiny climb rates", () => {
  assert.equal(climb(0.3), "Level flight");
  assert.equal(climb(-0.3), "Level flight");
  assert.equal(climb(8), "Climbing");
  assert.equal(climb(-8), "Descending");
});

it("finds airlines only from airline callsigns", () => {
  assert.equal(airlineName("AIC101"), "Air India");
  assert.equal(airlineName("IGO5QY"), "IndiGo");
  assert.equal(airlineName("ZZZ123"), null);
  assert.equal(airlineName("UPSET"), null);
  assert.equal(airlineName(null), null);
});
