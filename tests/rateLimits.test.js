import assert from "node:assert/strict";
import { it } from "node:test";
import request from "supertest";
import { silenceLogs } from "./helpers/fakeOpenSky.js";
import app from "../src/app.js";

silenceLogs();

// No data is loaded here, so requests that get past the limiter return 503.
async function statuses(path, count) {
  const seen = [];
  for (let i = 0; i < count; i += 1) {
    seen.push((await request(app).get(path)).status);
  }
  return seen;
}

it("allows 30 flight path requests, then blocks only flight paths", async () => {
  const seen = await statuses("/api/aircraft/80aaaa/track", 31);

  assert.ok(seen.slice(0, 30).every((status) => status === 503));
  assert.equal(seen[30], 429);
  assert.equal((await request(app).get("/api/stats")).status, 503);
});

it("blocks a client after 100 requests a minute", async () => {
  await statuses("/api/stats", 100);
  const res = await request(app).get("/api/stats");

  assert.equal(res.status, 429);
  assert.ok(res.body.error);
  assert.ok(Number(res.headers["retry-after"]) > 0);
});

it("never blocks the health check", async () => {
  assert.equal((await request(app).get("/api/health")).status, 200);
});
