/**
 * Express Application Factory
 *
 * Creates and configures the Express app but does NOT call listen().
 * This makes the app fully importable in integration tests via supertest
 * without binding to a real port.
 *
 * Middleware order:
 *  1. CORS
 *  2. Body parsers
 *  3. Routes
 *  4. 404 handler
 *  5. Global error handler (must be last)
 */

// Makes async route errors forwarded to the error handler automatically
import "express-async-errors";

import express from "express";
import { corsMiddleware } from "./middleware/cors";
import { errorHandler } from "./middleware/errorHandler";
import { router } from "./routes";

export function createApp() {
  const app = express();

  // ── Global Middleware ──────────────────────────────────────────────────────
  app.use(corsMiddleware);
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));

  // ── Routes ─────────────────────────────────────────────────────────────────
  app.use("/api", router);

  // ── 404 Catch-all ──────────────────────────────────────────────────────────
  app.use((_req, res) => {
    res.status(404).json({ error: "Not Found", message: "Route does not exist" });
  });

  // ── Global Error Handler (must be LAST) ────────────────────────────────────
  app.use(errorHandler);

  return app;
}
