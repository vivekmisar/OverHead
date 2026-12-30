
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  getAircraftStates,
} from "../src/services/openskyService.js";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({
  path: path.resolve(scriptDir, "../.env"),
});

async function testService() {
  const result = await getAircraftStates({
    lamin: 45.8389,
    lomin: 5.9962,
    lamax: 47.8229,
    lomax: 10.5226,
  });

  console.log("Aircraft service test passed.");
  console.log("API timestamp:", result.time);
  console.log("Aircraft count:", result.count);
  console.log("Geographic bounds:", result.bounds);

  console.log("Sample aircraft:");
  console.dir(result.aircraft.slice(0, 3), {
    depth: null,
  });
}

testService().catch((error) => {
  console.error("Service test failed:", error.message);
  process.exitCode = 1;
});
