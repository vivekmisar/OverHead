import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import {
  networkError,
  openSky,
  rawAircraft,
  reply,
} from "./helpers/fakeOpenSky.js";
import { getAccessToken, invalidateAccessToken } from "../src/services/openskyAuth.js";
import { getAircraftStates, getAircraftTrack } from "../src/services/openskyService.js";

const bounds = { lamin: 6, lomin: 68, lamax: 37, lomax: 98 };
const defaults = { ...openSky };

beforeEach(() => {
  Object.assign(openSky, defaults, {
    calls: { token: 0, states: 0, track: 0 },
  });
  invalidateAccessToken("token");
});

describe("aircraft states", () => {
  it("turns OpenSky arrays into named fields", async () => {
    const { count, aircraft } = await getAircraftStates(bounds);

    assert.equal(count, 1);
    assert.equal(aircraft[0].callsign, "AIC101");
    assert.equal(aircraft[0].latitude, 20);
    assert.equal(aircraft[0].longitude, 77);
    assert.equal(aircraft[0].category, 4);
    assert.equal(openSky.lastUrl.searchParams.get("extended"), "1");
  });

  it("handles blank callsigns, malformed rows and no aircraft", async () => {
    openSky.states = () =>
      reply({ states: [rawAircraft({ callsign: "   " }), ["short"], null] });
    const { count, aircraft } = await getAircraftStates(bounds);
    assert.equal(count, 1);
    assert.equal(aircraft[0].callsign, null);

    openSky.states = () => reply({ time: 1, states: null });
    assert.equal((await getAircraftStates(bounds)).count, 0);
  });

  it("rejects invalid bounds without calling OpenSky", async () => {
    for (const bad of [
      { ...bounds, lamin: undefined },
      { ...bounds, lamax: "abc" },
      { ...bounds, lamin: 50 },
      { ...bounds, lomax: 200 },
    ]) {
      await assert.rejects(getAircraftStates(bad));
    }
    assert.equal(openSky.calls.states, 0);
  });
});

describe("tokens", () => {
  it("shares one token request and then reuses the token", async () => {
    await Promise.all([getAccessToken(), getAccessToken()]);
    await getAccessToken();

    assert.equal(openSky.calls.token, 1);
  });

  it("refreshes a rejected token and retries once", async () => {
    openSky.states = () =>
      openSky.calls.states === 1 ? reply("", 401) : reply({ states: [] });

    assert.equal((await getAircraftStates(bounds)).count, 0);
    assert.equal(openSky.calls.token, 2);
    assert.equal(openSky.calls.states, 2);
  });

  it("gives up if the new token is rejected too", async () => {
    openSky.states = () => reply("", 401);

    await assert.rejects(getAircraftStates(bounds), { status: 502 });
    assert.equal(openSky.calls.states, 2);
  });
});

describe("OpenSky failures", () => {
  const cases = [
    ["login service unreachable", { token: networkError }, 502],
    ["wrong credentials", { token: () => reply({}, 401) }, 502],
    ["OpenSky unreachable", { states: networkError }, 502],
    ["server error", { states: () => reply("", 500) }, 502],
    ["unreadable response", { states: () => reply("<html>") }, 502],
    ["rate limit without a wait time", { states: () => reply("", 429) }, 503],
  ];

  for (const [name, handlers, status] of cases) {
    it(`reports ${name} as ${status}`, async () => {
      Object.assign(openSky, handlers);

      await assert.rejects(getAircraftStates(bounds), {
        name: "UpstreamError",
        status,
        retryAfterSeconds: null,
      });
    });
  }

  it("passes on the wait time when rate limited", async () => {
    openSky.states = () =>
      reply("", 429, { "X-Rate-Limit-Retry-After-Seconds": "120" });

    await assert.rejects(getAircraftStates(bounds), {
      status: 503,
      retryAfterSeconds: 120,
    });
  });
});

describe("flight paths", () => {
  it("names waypoint fields and drops points without a position", async () => {
    openSky.track = () =>
      reply({
        callsign: "AIC1  ",
        startTime: 1,
        endTime: 2,
        path: [
          [1, 20, 77, 100, 90, false],
          [2, null, 77, 100, 90, false],
        ],
      });

    assert.deepEqual(await getAircraftTrack("80aaaa"), {
      icao24: "80aaaa",
      callsign: "AIC1",
      startTime: 1,
      endTime: 2,
      path: [
        {
          time: 1,
          latitude: 20,
          longitude: 77,
          barometricAltitudeMeters: 100,
          trueTrackDegrees: 90,
          onGround: false,
        },
      ],
    });
  });

  it("returns null when OpenSky has no path", async () => {
    openSky.track = () => reply("", 404);
    assert.equal(await getAircraftTrack("80aaaa"), null);

    openSky.track = () => reply({ path: null });
    assert.equal(await getAircraftTrack("80aaaa"), null);
  });
});
