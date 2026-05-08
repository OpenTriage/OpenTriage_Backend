/**
 * Express type augmentation
 *
 * Adds `req.user` to every Express Request so controllers have fully-typed
 * access to the authenticated user without casting.
 */

import "express";

export interface AuthUser {
  id: string;
  githubId: number;
  username: string;
  avatarUrl: string;
  role: string | null;
  githubAccessToken: string | null;
  createdAt: string;
  updatedAt: string;
}

declare global {
  namespace Express {
    interface Request {
      /** Set by the `authenticate` middleware when a valid JWT is present. */
      user?: AuthUser;
    }
  }
}
