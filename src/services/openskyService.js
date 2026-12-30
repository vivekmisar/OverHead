
import {
  getAccessToken,
  invalidateAccessToken,
} from "./openskyAuth.js";
import { UpstreamError } from "../errors/UpstreamError.js";

const API_URL = "https://opensky-network.org/api";
const REQUEST_TIMEOUT_MS = 15_000;

const BOUND_KEYS = ["lamin", "lomin", "lamax", "lomax"];

function validateBounds(bounds) {
  for (const key of BOUND_KEYS) {
    if (
      bounds[key] === undefined ||
      bounds[key] === null ||
      bounds[key] === ""
    ) {
      throw new Error(`Missing geographic parameter: ${key}`);
    }
  }

  const box = Object.fromEntries(
    BOUND_KEYS.map((key) => [key, Number(bounds[key])])
  );

  if (!Object.values(box).every(Number.isFinite)) {
    throw new Error("Geographic bounds must be valid numbers.");
  }

  if (
    box.lamin < -90 ||
    box.lamax > 90 ||
    box.lamin >= box.lamax
  ) {
    throw new Error("Invalid latitude bounds.");
  }

  if (
    box.lomin < -180 ||
    box.lomax > 180 ||
    box.lomin >= box.lomax
  ) {
    throw new Error("Invalid longitude bounds.");
  }

  return box;
}

function normalizeAircraft(state) {
  if (!Array.isArray(state) || state.length < 17) {
    return null;
  }

  return {
    icao24: state[0] ?? null,
    callsign:
      typeof state[1] === "string"
        ? state[1].trim() || null
        : null,
    originCountry: state[2] ?? null,
    timePosition: state[3] ?? null,
    lastContact: state[4] ?? null,
    longitude: state[5] ?? null,
    latitude: state[6] ?? null,
    barometricAltitudeMeters: state[7] ?? null,
    onGround: state[8] ?? null,
    velocityMetersPerSecond: state[9] ?? null,
    trueTrackDegrees: state[10] ?? null,
    verticalRateMetersPerSecond: state[11] ?? null,
    geometricAltitudeMeters: state[13] ?? null,
    squawk: state[14] ?? null,
    positionSource: state[16] ?? null,
    category: state[17] ?? null,
  };
}

async function requestStates(accessToken, params) {
  try {
    return await fetch(`${API_URL}/states/all?${params}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (cause) {
    throw new UpstreamError("Could not reach OpenSky, or it timed out.", {
      cause,
    });
  }
}

export async function getAircraftStates(bounds) {
  // Require a bounding box to avoid accidental global requests.
  const box = validateBounds(bounds);

  const params = new URLSearchParams(
    Object.entries(box).map(([key, value]) => [
      key,
      String(value),
    ])
  );

  // Ask OpenSky to include the aircraft category.
  params.set("extended", "1");

  let token = await getAccessToken();
  let response = await requestStates(token, params);

  // If the token is rejected, refresh it and retry once.
  if (response.status === 401) {
    invalidateAccessToken(token);
    token = await getAccessToken();
    response = await requestStates(token, params);
  }

  // Out of credits: pass on how long OpenSky asked us to wait.
  if (response.status === 429) {
    const seconds = Number(
      response.headers.get("X-Rate-Limit-Retry-After-Seconds")
    );

    throw new UpstreamError("OpenSky rate limit reached.", {
      status: 503,
      retryAfterSeconds: seconds > 0 ? Math.ceil(seconds) : null,
    });
  }

  if (!response.ok) {
    throw new UpstreamError(
      `OpenSky request failed with HTTP ${response.status}.`
    );
  }

  let data;

  try {
    data = await response.json();
  } catch (cause) {
    throw new UpstreamError("OpenSky returned an unreadable response.", {
      cause,
    });
  }

  const rawStates = Array.isArray(data.states)
    ? data.states
    : [];

  const aircraft = rawStates
    .map(normalizeAircraft)
    .filter(Boolean);

  return {
    time: data.time ?? null,
    queriedAt: new Date().toISOString(),
    count: aircraft.length,
    bounds: box,
    aircraft,
  };
}
