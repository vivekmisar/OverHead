import "dotenv/config";
import app from "./app.js";
import { startPolling } from "./services/aircraftStore.js";

// Without credentials every update would fail, so stop straight away.
for (const name of ["OPENSKY_CLIENT_ID", "OPENSKY_CLIENT_SECRET"]) {
  if (!process.env[name]) {
    console.error(`Missing ${name}. Copy .env.example to .env and fill it in.`);
    process.exit(1);
  }
}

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

// On Ctrl+C or a hosting restart, finish open requests before exiting.
function shutDown() {
  console.log("Shutting down...");
  server.close(() => process.exit(0));

  // Don't wait forever for a request that never finishes.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.once("SIGINT", shutDown);
process.once("SIGTERM", shutDown);
