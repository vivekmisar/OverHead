import assert from "node:assert/strict";
import { it } from "node:test";
import {
  filterAircraft,
  NO_FILTERS,
  readAircraft,
  searchAircraft,
  summarize,
} from "./aircraft.js";

const fleet = readAircraft(
  {
    ageSeconds: 10,
    rows: [
      ["80aaaa", "AIC101", 77, 28, 11000, 250, 90, 5, "India"],
      ["80bbbb", "AIC1010", 77, 28, 2000, 90, 90, 0, "India"],
      ["4b0001", "SWR22", 8, 47, null, null, null, 0, "Switzerland"],
      ["ff1234", null, 0, 0, 18318, 492, 10, 0, null],
    ],
  },
  100
);
const ids = (list) => list.map((a) => a.icao24);
const filter = (filters) => ids(filterAircraft(fleet, { ...NO_FILTERS, ...filters }));

it("reads API rows", () => {
  assert.equal(fleet[0].airline, "Air India");
  assert.equal(fleet[0].country, "India");
  assert.equal(fleet[0].seenAt, 85);
});

it("filters, combines filters and leaves out unknown values", () => {
  assert.equal(filterAircraft(fleet, NO_FILTERS), fleet);
  assert.deepEqual(filter({ country: "India", altitude: "high" }), ["80aaaa"]);
  assert.deepEqual(filter({ airline: "Swiss" }), ["4b0001"]);
  assert.deepEqual(filter({ altitude: "low" }), ["80bbbb"]);
  assert.deepEqual(filter({ speed: "slow" }), ["80bbbb"]);
});

it("searches by callsign, airline and aircraft ID, best match first", () => {
  assert.deepEqual(ids(searchAircraft(fleet, "aic101")), ["80aaaa", "80bbbb"]);
  assert.deepEqual(ids(searchAircraft(fleet, " AIC 101 ")), ["80aaaa", "80bbbb"]);
  assert.deepEqual(ids(searchAircraft(fleet, "india")), ["80aaaa", "80bbbb"]);
  assert.deepEqual(ids(searchAircraft(fleet, "FF12")), ["ff1234"]);
  assert.deepEqual(searchAircraft(fleet, "zzz"), []);
  assert.deepEqual(searchAircraft(fleet, "  "), []);
  assert.equal(searchAircraft(fleet, "a", 1).length, 1);
});

it("summarizes without unknown or impossible readings", () => {
  const stats = summarize(fleet);

  assert.equal(stats.averageAltitude, 6500);
  assert.equal(stats.averageSpeed, 170);
  assert.equal(stats.highest.icao24, "80aaaa");
  assert.equal(stats.fastest.icao24, "80aaaa");
  assert.deepEqual(stats.countries, [
    { name: "India", count: 2 },
    { name: "Switzerland", count: 1 },
  ]);
});

it("summarizes an empty list", () => {
  assert.equal(summarize([]).averageSpeed, null);
  assert.equal(summarize([]).highest, null);
});
