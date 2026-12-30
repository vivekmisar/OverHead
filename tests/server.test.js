import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { it } from "node:test";

it("refuses to start without OpenSky credentials", () => {
  // Empty values also stop dotenv from filling them in from a real .env file.
  const { status, stderr } = spawnSync(process.execPath, ["src/server.js"], {
    env: { ...process.env, OPENSKY_CLIENT_ID: "", OPENSKY_CLIENT_SECRET: "" },
    encoding: "utf8",
    timeout: 10_000,
  });

  assert.equal(status, 1);
  assert.match(stderr, /Missing OPENSKY_CLIENT_ID/);
});
