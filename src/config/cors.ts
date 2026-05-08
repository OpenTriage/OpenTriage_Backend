/**
 * CORS Allowed Origins
 *
 * Centralised list of allowed frontend origins.
 * Added to here once; used by both Express cors() and Socket.io.
 */

export const ALLOWED_ORIGINS: string[] = [
  "http://localhost:5173",    // Vite dev
  "http://localhost:3000",    // Next.js dev
  "https://open-triage.vercel.app",
  "https://opentriage.onrender.com",
];

/**
 * Returns true if an origin is permitted.
 * Also allows any *.vercel.app preview deployment.
 */
export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return false;
  return ALLOWED_ORIGINS.includes(origin) || origin.endsWith(".vercel.app");
}
