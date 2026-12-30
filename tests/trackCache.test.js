import assert from "node:assert/strict";
import { beforeEach, it, mock } from "node:test";
import { openSky, reply } from "./helpers/fakeOpenSky.js";
import { getCachedTrack } from "../src/services/trackCache.js";

const working = openSky.track;

mock.timers.enable({ apis: ["Date"], now: Date.now() });

beforeEach(() => {
  // Move far enough ahead that nothing cached by another test survives.
  mock.timers.tick(24 * 60 * 60_000);
  openSky.track = working;
  openSky.calls.track = 0;
});

it("shares one OpenSky call between simultaneous requests", async () => {
  await Promise.all(Array.from({ length: 20 }, () => getCachedTrack("80aaaa")));

  assert.equal(openSky.calls.track, 1);
});

it("caches for 5 minutes", async () => {
  await getCachedTrack("80aaaa");
  mock.timers.tick(299_000);
  await getCachedTrack("80aaaa");
  assert.equal(openSky.calls.track, 1);

  mock.timers.tick(1_000);
  await getCachedTrack("80aaaa");
  assert.equal(openSky.calls.track, 2);
});

it("remembers that an aircraft has no path", async () => {
  openSky.track = () => reply("", 404);

  assert.equal(await getCachedTrack("80aaaa"), null);
  assert.equal(await getCachedTrack("80aaaa"), null);
  assert.equal(openSky.calls.track, 1);
});

it("does not cache failures", async () => {
  openSky.track = () => reply("", 500);
  await assert.rejects(getCachedTrack("80aaaa"), { status: 502 });

  openSky.track = working;
  assert.equal((await getCachedTrack("80aaaa")).path.length, 1);
});

it("stops asking OpenSky while out of credits, but serves cached paths", async () => {
  await getCachedTrack("80aaaa");

  openSky.track = () =>
    reply("", 429, { "X-Rate-Limit-Retry-After-Seconds": "60" });
  await assert.rejects(getCachedTrack("80bbbb"), { retryAfterSeconds: 60 });

  openSky.track = working;
  mock.timers.tick(59_000);
  await assert.rejects(getCachedTrack("80bbbb"), {
    status: 503,
    retryAfterSeconds: 1,
  });
  assert.equal(openSky.calls.track, 2);
  assert.equal((await getCachedTrack("80aaaa")).path.length, 1);

  mock.timers.tick(1_000);
  assert.equal((await getCachedTrack("80bbbb")).path.length, 1);
});
