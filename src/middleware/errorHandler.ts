/**
 * Global Error Handler
 *
 * Catches any error thrown (or passed to `next(err)`) inside a route.
 * Must be registered LAST in app.ts after all routes.
 *
 * By installing `express-async-errors`, async route handlers no longer
 * need individual try/catch — unhandled promise rejections are forwarded here.
 */

import type { Request, Response, NextFunction } from "express";

export interface AppError extends Error {
  status?: number;
  /** If true, this is a known operational error (not a bug). */
  isOperational?: boolean;
}

export function errorHandler(
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const status = err.status ?? 500;
  const message = err.message ?? "Internal Server Error";

  if (status >= 500) {
    console.error(`[Error] ${status} — ${message}`, err.stack);
  } else {
    console.warn(`[Error] ${status} — ${message}`);
  }

  res.status(status).json({
    error: status >= 500 ? "Internal Server Error" : message,
    ...(process.env.NODE_ENV === "development" && status >= 500
      ? { stack: err.stack }
      : {}),
  });
}

/**
 * Convenience factory — creates an AppError with a specific HTTP status code.
 *
 * @example
 *   throw createError(404, "Issue not found");
 */
export function createError(status: number, message: string): AppError {
  const err: AppError = new Error(message);
  err.status = status;
  err.isOperational = true;
  return err;
}
