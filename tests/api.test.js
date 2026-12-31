import assert from "node:assert/strict";
import { before, describe, it, mock } from "node:test";
import request from "supertest";
import {
  openSky,
  rawAircraft,
  reply,
  settle,
  silenceLogs,
} from "./helpers/fakeOpenSky.js";
import app from "../src/app.js";
import { startPolling } from "../src/services/aircraftStore.js";

silenceLogs();

// Otherwise the real 90-second poll timer would keep this file running.
mock.timers.enable({ apis: ["setTimeout"] });

const get = (path) => request(app).get(path);

describe("before any data has loaded", () => {
  for (const path of [
    "/api/aircraft",
    "/api/aircraft/80aaaa",
    "/api/aircraft/80aaaa/track",
    "/api/stats",
  ]) {
    it(`returns 503 for ${path}`, async () => {
      const res = await get(path);

      assert.equal(res.status, 503);
      assert.ok(res.body.error);
    });
  }
});

it("is healthy but reports that no data has loaded", async () => {
  const res = await get("/api/health");

  assert.equal(res.status, 200);
  assert.deepEqual(res.body.data, {
    loaded: false,
    ageSeconds: null,
    stale: null,
  });
});

describe("with data", () => {
  before(async () => {
    openSky.states = () =>
      reply({
        time: 1,
        states: [
          rawAircraft(),
          rawAircraft({ icao24: "80bbbb", callsign: "IGO22", onGround: true }),
        ],
      });
    startPolling();
    await settle();
  });

  it("reports health", async () => {
    const res = await get("/api/health");

    assert.equal(res.status, 200);
    assert.equal(res.body.status, "ok");
    assert.equal(res.body.data.loaded, true);
    assert.equal(res.body.data.stale, false);
  });

  it("lists and filters aircraft", async () => {
    const all = await get("/api/aircraft");
    assert.equal(all.status, 200);
    assert.equal(all.body.count, 2);
    assert.equal(all.body.stale, false);

    const { body } = await get("/api/aircraft?search=igo&onGround=true");
    assert.equal(body.total, 2);
    assert.equal(body.count, 1);
    assert.equal(body.aircraft[0].icao24, "80bbbb");
  });

  for (const query of [
    "minAltitude=abc",
    "minAltitude=",
    "onGround=yes",
    "serach=typo",
    "minAltitude=5&maxAltitude=1",
    "minSpeed=5&maxSpeed=1",
    "search=a&search=b",
  ]) {
    it(`rejects ?${query}`, async () => {
      const res = await get(`/api/aircraft?${query}`);

      assert.equal(res.status, 400);
      assert.ok(res.body.details.length > 0);
    });
  }

  it("returns one aircraft, accepting an uppercase code", async () => {
    const res = await get("/api/aircraft/80AAAA");

    assert.equal(res.status, 200);
    assert.equal(res.body.aircraft.callsign, "AIC101");
  });

  it("separates invalid codes from untracked aircraft", async () => {
    assert.equal((await get("/api/aircraft/xyz")).status, 400);
    assert.equal((await get("/api/aircraft/80cccc")).status, 404);
  });

  it("returns compact positions of airborne aircraft", async () => {
    const res = await get("/api/aircraft/positions");

    assert.equal(res.status, 200);
    assert.equal(res.body.count, 1);
    assert.equal(res.body.rows[0][0], "80aaaa");
    assert.equal(res.body.rows[0].length, res.body.fields.length);
    assert.ok(res.body.nextUpdateSeconds >= 10);
  });

  it("returns stats", async () => {
    const res = await get("/api/stats");

    assert.equal(res.status, 200);
    assert.equal(res.body.total, 2);
    assert.equal(res.body.airborne, 1);
  });

  it("returns a flight path", async () => {
    const res = await get("/api/aircraft/80aaaa/track");

    assert.equal(res.status, 200);
    assert.equal(res.body.path.length, 1);
  });

  it("never asks OpenSky for the path of an untracked aircraft", async () => {
    const calls = openSky.calls.track;

    assert.equal((await get("/api/aircraft/80cccc/track")).status, 404);
    assert.equal(openSky.calls.track, calls);
  });

  it("returns 404 when there is no flight path", async () => {
    openSky.track = () => reply("", 404);

    assert.equal((await get("/api/aircraft/80bbbb/track")).status, 404);
  });

  it("returns JSON for unknown routes", async () => {
    const res = await get("/api/nope");

    assert.equal(res.status, 404);
    assert.equal(res.body.error, "Route not found");
  });

  it("treats malformed requests as the client's mistake", async () => {
    assert.equal((await get("/api/aircraft/%E0")).status, 400);

    const res = await request(app)
      .post("/api/aircraft")
      .set("Content-Type", "application/json")
      .send("{broken");
    assert.equal(res.status, 400);
    assert.equal(res.body.error, "Invalid request");
  });

  it("serves every request from a single poll", () => {
    assert.equal(openSky.calls.states, 1);
  });
});
