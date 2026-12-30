import "dotenv/config";
import app from "./app.js";

const PORT = Number(process.env.PORT) || 5000;

const server = app.listen(PORT, () => {
  console.log(
    `Flight Tracker API running at http://localhost:${PORT}`
  );
});

// Report startup errors clearly
server.on("error", (error) => {
  console.error("Failed to start server:", error.message);
  process.exit(1);
});