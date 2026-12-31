import express from "express";
import compression from "compression";
import cors from "cors";
import helmet from "helmet";
import aircraftRoutes from "./routes/aircraftRoutes.js";
import { getStats } from "./controllers/aircraftController.js";
import { HttpError } from "./errors/HttpError.js";
import { UpstreamError } from "./errors/UpstreamError.js";
import { apiLimiter } from "./middleware/rateLimits.js";
import { getSnapshot } from "./services/aircraftStore.js";

const app = express();

// Security-related HTTP headers
app.use(helmet());

// Development configuration.
// We will restrict this to our frontend origin before production.
app.use(cors());

// Aircraft lists are large and repetitive, so they shrink a lot.
app.use(compression());

// Parse incoming JSON request bodies
app.use(express.json({ limit: "100kb" }));

// Health-check endpoint. Stays 200 when OpenSky is down, because restarting
// our server wouldn't fix that; `data` shows whether updates are arriving.
app.get("/api/health", (req, res) => {
  const snapshot = getSnapshot();

  res.status(200).json({
    status: "ok",
    message: "Flight Tracker API is running",
    timestamp: new Date().toISOString(),
    data: {
      loaded: snapshot !== null,
      ageSeconds: snapshot?.ageSeconds ?? null,
      stale: snapshot?.stale ?? null,
    },
  });
});

app.get("/", (req, res) => {
  res.send("Ts is working !!")
})


// Placed after the health check, so monitoring is never blocked.
app.use("/api", apiLimiter);

app.use("/api/aircraft", aircraftRoutes);
app.get("/api/stats", getStats);

// Handle unknown routes
app.use((req, res) => {
  res.status(404).json({
    error: "Route not found",
  });
});

// Handle unexpected server errors
app.use((err, req, res, next) => {
  // The client's request was the problem: tell them what to fix.
  if (err instanceof HttpError) {
    return res.status(err.status).json({
      error: err.message,
      details: err.details,
    });
  }

  // Express itself rejected the request, e.g. broken JSON or a bad URL.
  if (err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: "Invalid request" });
  }

  // OpenSky failed: log the reason, but keep the details from the client.
  if (err instanceof UpstreamError) {
    console.error(`${err.name}: ${err.message}`);

    if (err.retryAfterSeconds !== null) {
      res.set("Retry-After", String(err.retryAfterSeconds));
    }

    return res.status(err.status).json({
      error: "Live flight data is temporarily unavailable",
    });
  }

  console.error(err);

  res.status(500).json({
    error: "Internal server error",
  });
});

export default app;