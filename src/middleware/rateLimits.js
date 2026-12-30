import { rateLimit } from "express-rate-limit";

// Limits are counted per client IP address, in this server's memory.
const shared = {
  standardHeaders: "draft-8", // tells clients how many requests are left
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later" },
};

// Generous: these requests only read from memory.
export const apiLimiter = rateLimit({
  ...shared,
  windowMs: 60_000,
  limit: 100,
});

// Strict: a flight path can cost 4 of our 4,000 daily credits.
export const trackLimiter = rateLimit({
  ...shared,
  windowMs: 15 * 60_000,
  limit: 30,
});
