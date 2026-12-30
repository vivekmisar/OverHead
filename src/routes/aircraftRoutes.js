import { Router } from "express";
import {
  getAircraft,
  getTrack,
  listAircraft,
} from "../controllers/aircraftController.js";
import { trackLimiter } from "../middleware/rateLimits.js";

const router = Router();

router.get("/", listAircraft);
router.get("/:icao24", getAircraft);
router.get("/:icao24/track", trackLimiter, getTrack);

export default router;
