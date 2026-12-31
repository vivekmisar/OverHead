import { POLL_INTERVAL_MS } from "../config/polling.js";
import { TRACKED_REGION } from "../config/region.js";
import { getAircraftStates } from "./openskyService.js";

// Missing two updates in a row means the data is no longer live.
const STALE_AFTER_MS = POLL_INTERVAL_MS * 2;

// The latest successful result, shared by every client.
let snapshot = null;
let polling = false;

async function poll() {
  let delay = POLL_INTERVAL_MS;

  try {
    const result = await getAircraftStates(TRACKED_REGION.bounds);
    snapshot = { region: TRACKED_REGION.name, ...result };
    console.log(`Aircraft updated: ${snapshot.count} in ${snapshot.region}`);
  } catch (error) {
    // Keep the previous snapshot: slightly old data beats no data.
    console.error("Aircraft update failed:", error.message);

    // If we ran out of credits, wait as long as OpenSky asked us to.
    delay = Math.max(delay, (error.retryAfterSeconds ?? 0) * 1000);
  }

  // Schedule the next poll only once this one is done, so they never overlap.
  setTimeout(poll, delay);
}

export function startPolling() {
  if (polling) return;

  polling = true;
  poll();
}

// Returns null until the first poll succeeds.
export function getSnapshot() {
  if (!snapshot) return null;

  const ageMs = Date.now() - Date.parse(snapshot.queriedAt);

  return {
    ...snapshot,
    ageSeconds: Math.round(ageMs / 1000),
    stale: ageMs > STALE_AFTER_MS,
    // When a client should ask again. Never 0, so late updates don't
    // make every client retry in a tight loop.
    nextUpdateSeconds: Math.max(
      10,
      Math.ceil((POLL_INTERVAL_MS - ageMs) / 1000) + 5
    ),
  };
}
