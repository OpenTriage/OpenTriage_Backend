/**
 * Authentication Middleware
 *
 * Verifies the JWT from the Authorization header (or ?token query param for SSE).
 * On success, attaches the full user record to `req.user`.
 * On failure, returns 401.
 *
 * Usage:
 *   router.get("/protected", authenticate, myController.handler);
 */

import type { Request, Response, NextFunction } from "express";
import { extractToken, verifyJwtToken } from "../lib/auth";
import { db } from "../db/client";
import { users } from "../db/schema";
import { eq } from "drizzle-orm";

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractToken(
    req.headers.authorization,
    req.query.token as string | undefined
  );

  if (!token) {
    res.status(401).json({ error: "Unauthorized", message: "No token provided" });
    return;
  }

  let payload: { user_id: string; role: string | null };
  try {
    payload = verifyJwtToken(token);
  } catch {
    res.status(401).json({ error: "Unauthorized", message: "Invalid or expired token" });
    return;
  }

  // Fetch the full user record so controllers don't need to do an extra DB hit
  const userRecords = await db
    .select({
      id: users.id,
      githubId: users.githubId,
      username: users.username,
      avatarUrl: users.avatarUrl,
      role: users.role,
      githubAccessToken: users.githubAccessToken,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .where(eq(users.id, payload.user_id))
    .limit(1);

  if (userRecords.length === 0) {
    res.status(401).json({ error: "Unauthorized", message: "User not found" });
    return;
  }

  req.user = userRecords[0];
  next();
}
