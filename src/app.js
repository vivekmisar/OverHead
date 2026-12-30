import express from "express";
import cors from "cors";
import helmet from "helmet";

const app = express();

// Security-related HTTP headers
app.use(helmet());

// Development configuration.
// We will restrict this to our frontend origin before production.
app.use(cors());

// Parse incoming JSON request bodies
app.use(express.json({ limit: "100kb" }));

// Health-check endpoint
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    message: "Flight Tracker API is running",
    timestamp: new Date().toISOString(),
  });
});

app.get("/", (req, res) => {
  res.send("Ts is working !!")
})


// Handle unknown routes
app.use((req, res) => {
  res.status(404).json({
    error: "Route not found",
  });
});

// Handle unexpected server errors
app.use((err, req, res, next) => {
  console.error(err);

  res.status(500).json({
    error: "Internal server error",
  });
});

export default app;