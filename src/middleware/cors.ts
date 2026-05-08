/**
 * CORS Middleware
 *
 * Configured using the central allowed-origins list from `config/cors.ts`.
 * Import and mount this before any routes in app.ts.
 */

import cors from "cors";
import { isAllowedOrigin } from "../config/cors";

export const corsMiddleware = cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (e.g., curl, Postman, server-to-server)
    if (!origin || isAllowedOrigin(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS: Origin "${origin}" is not allowed`));
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  maxAge: 86400, // Cache preflight response for 24 hours
});
