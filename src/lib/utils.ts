/**
 * Shared utility helpers used throughout the codebase.
 */

import { v4 as uuidv4 } from "uuid";

/**
 * Generate a new UUID v4 string — used as the primary key for all records.
 */
export function generateId(): string {
  return uuidv4();
}

/**
 * Return the current UTC time as an ISO 8601 string.
 * Always use this instead of `new Date().toISOString()` so it can be
 * easily mocked in tests.
 */
export function now(): string {
  return new Date().toISOString();
}

/**
 * Safely parse a JSON string; returns null on failure rather than throwing.
 */
export function safeParseJson<T = unknown>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * Truncate a string to `maxLength` characters, appending "…" if trimmed.
 */
export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength) + "…";
}

/**
 * Sleep for `ms` milliseconds — useful for rate-limit back-off in scripts.
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
