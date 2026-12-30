import assert from "node:assert/strict";
import { it, mock } from "node:test";
import {
  networkError,
  openSky,
  rawAircraft,
  reply,
  settle,
  silenceLogs,
} from "./helpers/fakeOpenSky.js";
import { getSnapshot, startPolling } from "../src/services/aircraftStore.js";

silenceLogs();
mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.now() });

const working = () => reply({ time: 1, states: [rawAircraft()] });

async function advance(seconds) {
  mock.timers.tick(seconds * 1000);
  await settle();
}

// One continuous story: each step carries on from the one before.
it("polls through failures and recovery", async (t) => {
  await t.test("has no data if the first poll fails", async () => {
    openSky.states = networkError;
    startPolling();
    startPolling(); // a second start must not create a second timer
    await settle();

    assert.equal(openSky.calls.states, 1);
    assert.equal(getSnapshot(), null);
  });

  await t.test("polls every 90 seconds", async () => {
    openSky.states = working;
    await advance(89);
    assert.equal(openSky.calls.states, 1);

    await advance(1);
    assert.equal(openSky.calls.states, 2);
    assert.equal(getSnapshot().count, 1);
    assert.equal(getSnapshot().stale, false);
  });

  await t.test("keeps old data in an outage and marks it stale", async () => {
    openSky.states = networkError;
    await advance(90);
    assert.equal(getSnapshot().ageSeconds, 90);
    assert.equal(getSnapshot().stale, false);

    await advance(91);
    assert.equal(getSnapshot().count, 1);
    assert.equal(getSnapshot().stale, true);
  });

  await t.test("waits as long as OpenSky asks when rate limited", async () => {
    openSky.states = () =>
      reply("", 429, { "X-Rate-Limit-Retry-After-Seconds": "600" });
    await advance(90);
    const calls = openSky.calls.states;

    openSky.states = working;
    await advance(599);
    assert.equal(openSky.calls.states, calls);

    await advance(1);
    assert.equal(openSky.calls.states, calls + 1);
    assert.equal(getSnapshot().stale, false);
  });

  await t.test("never overlaps polls when OpenSky is slow", async () => {
    let finish;
    openSky.states = () =>
      new Promise((resolve) => {
        finish = () => resolve(working());
      });
    await advance(90);
    const calls = openSky.calls.states;

    await advance(500);
    assert.equal(openSky.calls.states, calls);

    finish();
    await settle();
    assert.equal(getSnapshot().ageSeconds, 0);
  });
});
