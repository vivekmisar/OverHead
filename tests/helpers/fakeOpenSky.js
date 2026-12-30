// Replaces fetch() so tests never touch the network or spend credits.
// Import this file before anything from src/.
import { mock } from "node:test";

process.env.OPENSKY_CLIENT_ID = "test-id";
process.env.OPENSKY_CLIENT_SECRET = "test-secret";

export function reply(body, status = 200, headers = {}) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return new Response(text, { status, headers });
}

export function networkError() {
  throw new TypeError("fetch failed");
}

// Builds one aircraft in OpenSky's raw array format.
export function rawAircraft({
  icao24 = "80aaaa",
  callsign = "AIC101  ",
  country = "India",
  altitude = 10000,
  onGround = false,
  speed = 250,
} = {}) {
  return [
    icao24, callsign, country, 1, 1, 77, 20, altitude, onGround,
    speed, 90, 0, null, altitude, null, false, 0, 4,
  ];
}

// Tests replace these handlers to choose how OpenSky behaves.
export const openSky = {
  token: () => reply({ access_token: "token", expires_in: 1800 }),
  states: () => reply({ time: 1, states: [rawAircraft()] }),
  track: () => reply({ path: [[1, 20, 77, 100, 90, false]] }),
  calls: { token: 0, states: 0, track: 0 },
  lastUrl: null,
};

globalThis.fetch = async (input) => {
  const url = String(input);
  const kind = url.includes("/token")
    ? "token"
    : url.includes("/states/all")
      ? "states"
      : url.includes("/tracks/all")
        ? "track"
        : null;

  if (!kind) throw new Error(`Unexpected request in a test: ${url}`);

  openSky.calls[kind] += 1;
  openSky.lastUrl = new URL(url);
  return openSky[kind]();
};

// Lets pending promises finish while timers are mocked.
export async function settle() {
  for (let i = 0; i < 50; i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
}

export function silenceLogs() {
  mock.method(console, "log", () => {});
  mock.method(console, "error", () => {});
}
