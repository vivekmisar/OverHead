import { UpstreamError } from "../errors/UpstreamError.js";
import { getSnapshot } from "../services/aircraftStore.js";

// Reads from memory only: a client request never triggers an OpenSky call.
export function listAircraft(req, res) {
  const snapshot = getSnapshot();

  if (!snapshot) {
    throw new UpstreamError("No aircraft data has been loaded yet.", {
      status: 503,
    });
  }

  res.json(snapshot);
}
