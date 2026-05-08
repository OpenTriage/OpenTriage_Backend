/**
 * Role-Based Access Middleware
 *
 * Must be used AFTER `authenticate` (which attaches `req.user`).
 *
 * Usage:
 *   router.post("/admin", authenticate, requireRole("MAINTAINER"), handler);
 */

import type { Request, Response, NextFunction } from "express";
import type { UserRole } from "../db/schema";

/**
 * Returns an Express middleware that rejects the request with 403
 * if the authenticated user does not have the required role.
 */
export function requireRole(role: UserRole) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized", message: "Not authenticated" });
      return;
    }

    if (req.user.role !== role) {
      res.status(403).json({
        error: "Forbidden",
        message: `This action requires the ${role} role`,
      });
      return;
    }

    next();
  };
}
