import { Router } from "express";
import {
  getAircraft,
  getTrack,
  listAircraft,
} from "../controllers/aircraftController.js";

const router = Router();

router.get("/", listAircraft);
router.get("/:icao24", getAircraft);
router.get("/:icao24/track", getTrack);

export default router;
