import "dotenv/config";
import app from "./app.js";
import { startPolling } from "./services/aircraftStore.js";

const PORT = Number(process.env.PORT) || 5000;

const server = app.listen(PORT);

// Express 5 also runs a listen() callback when startup fails,
// so use the "listening" event, which only fires on success.
server.on("listening", () => {
  console.log(
    `Flight Tracker API running at http://localhost:${PORT}`
  );

  // Start only once the port is ours, so a failed start costs no credits.
  startPolling();
});

// Report startup errors clearly
server.on("error", (error) => {
  console.error("Failed to start server:", error.message);
  process.exit(1);
});