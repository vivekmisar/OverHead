import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeStats,
  filterAircraft,
  toPositionRows,
} from "../src/services/aircraftQueries.js";

const plane = (icao24, callsign, originCountry, altitude, onGround, speed) => ({
  icao24,
  callsign,
  originCountry,
  barometricAltitudeMeters: altitude,
  onGround,
  velocityMetersPerSecond: speed,
});

const fleet = [
  plane("80aaaa", "AIC101", "India", 10000, false, 250),
  plane("80bbbb", "IGO22", "India", null, true, 0),
  plane("4b0001", null, "Switzerland", 5000, false, 150),
  plane("4b0002", "SWR1", null, null, false, null),
];

const ids = (filters) => filterAircraft(fleet, filters).map((a) => a.icao24);

describe("filterAircraft", () => {
  it("returns everything without filters", () => {
    assert.equal(ids({}).length, 4);
  });

  it("searches callsign and ICAO24, ignoring case", () => {
    assert.deepEqual(ids({ search: "aic" }), ["80aaaa"]);
    assert.deepEqual(ids({ search: "4B00" }), ["4b0001", "4b0002"]);
  });

  it("matches country, ignoring case and unknown countries", () => {
    assert.deepEqual(ids({ country: "india" }), ["80aaaa", "80bbbb"]);
  });

  it("filters by ground status", () => {
    assert.deepEqual(ids({ onGround: true }), ["80bbbb"]);
    assert.equal(ids({ onGround: false }).length, 3);
  });

  it("treats range limits as inclusive", () => {
    assert.deepEqual(ids({ minAltitude: 5000, maxAltitude: 5000 }), ["4b0001"]);
  });

  it("does not match unknown values, but does match zero", () => {
    assert.deepEqual(ids({ maxAltitude: 99999 }), ["80aaaa", "4b0001"]);
    assert.deepEqual(ids({ maxSpeed: 0 }), ["80bbbb"]);
  });

  it("combines filters", () => {
    assert.deepEqual(ids({ country: "India", onGround: false }), ["80aaaa"]);
  });
});

describe("toPositionRows", () => {
  const flying = {
    icao24: "80aaaa",
    callsign: "AIC101",
    longitude: 77,
    latitude: 20,
    barometricAltitudeMeters: 10000,
    geometricAltitudeMeters: 10200,
    velocityMetersPerSecond: 250,
    trueTrackDegrees: 90,
    timePosition: 995,
    originCountry: "India",
    onGround: false,
  };

  it("returns values in field order with the position's age", () => {
    assert.deepEqual(toPositionRows([flying], 1000), [
      ["80aaaa", "AIC101", 77, 20, 10000, 250, 90, 5, "India"],
    ]);
  });

  it("falls back to geometric altitude", () => {
    const rows = toPositionRows(
      [{ ...flying, barometricAltitudeMeters: null }],
      1000
    );
    assert.equal(rows[0][4], 10200);
  });

  it("leaves out aircraft that can't be drawn", () => {
    const rows = toPositionRows(
      [
        { ...flying, onGround: true },
        { ...flying, latitude: null },
        { ...flying, timePosition: null },
        { ...flying, timePosition: 399 },
      ],
      1000
    );
    assert.deepEqual(rows, []);
  });
});

describe("computeStats", () => {
  it("averages airborne aircraft with known values only", () => {
    const stats = computeStats(fleet);

    assert.equal(stats.total, 4);
    assert.equal(stats.airborne, 3);
    assert.equal(stats.onGround, 1);
    assert.equal(stats.altitudeMeters.average, 7500);
    assert.equal(stats.speedMetersPerSecond.average, 200);
    assert.equal(stats.altitudeMeters.max.icao24, "80aaaa");
  });

  it("counts countries, largest first", () => {
    assert.deepEqual(computeStats(fleet).countries, [
      { country: "India", count: 2 },
      { country: "Switzerland", count: 1 },
      { country: "Unknown", count: 1 },
    ]);
  });

  it("handles an empty list", () => {
    const stats = computeStats([]);

    assert.equal(stats.total, 0);
    assert.deepEqual(stats.altitudeMeters, { average: null, max: null });
  });
});
