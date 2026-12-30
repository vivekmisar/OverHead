import { Router } from "express";
import { listAircraft } from "../controllers/aircraftController.js";

const router = Router();

router.get("/", listAircraft);

export default router;
