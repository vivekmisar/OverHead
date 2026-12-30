import { TRACKED_REGION } from "../config/region.js";
import { getAircraftStates } from "../services/openskyService.js";

// Express 5 forwards rejected promises to the error handler,
// so no try/catch is needed here.
export async function listAircraft(req, res) {
  const result = await getAircraftStates(TRACKED_REGION.bounds);

  res.json({ region: TRACKED_REGION.name, ...result });
}
