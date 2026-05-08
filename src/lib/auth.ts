/**
 * JWT Authentication Helpers
 *
 * Provides:
 *  - createJwtToken  — sign a new token for a user
 *  - verifyJwtToken  — decode and verify a token
 *  - extractToken    — pull a bearer token from headers or query string
 */

import jwt from "jsonwebtoken";
import { env } from "../config/env";

export interface JwtPayload {
  user_id: string;
  role: string | null;
  exp?: number;
}

/**
 * Sign and return a JWT valid for 30 days.
 */
export function createJwtToken(userId: string, role: string | null): string {
  const payload: JwtPayload = {
    user_id: userId,
    role,
    exp: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60, // 30 days
  };
  return jwt.sign(payload, env.JWT_SECRET, { algorithm: "HS256" });
}

/**
 * Verify and decode a JWT token.
 * Throws if the token is invalid or expired.
 */
export function verifyJwtToken(token: string): JwtPayload {
  try {
    return jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
    }) as JwtPayload;
  } catch {
    throw new Error("Invalid or expired token");
  }
}

/**
 * Extract a Bearer token from an Authorization header or ?token query param.
 * Returns null if no token is found.
 *
 * The query-param fallback supports SSE connections where browsers cannot
 * set custom headers.
 */
export function extractToken(
  authHeader: string | undefined,
  queryToken: string | undefined
): string | null {
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }
  return queryToken ?? null;
}
