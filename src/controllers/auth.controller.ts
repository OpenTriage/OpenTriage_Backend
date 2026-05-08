import type { Request, Response } from "express";
import { db } from "../db/client";
import { users } from "../db/schema";
import { eq } from "drizzle-orm";
import { createJwtToken } from "../lib/auth";
import { generateId, now } from "../lib/utils";
import { createError } from "../middleware/errorHandler";
import { env } from "../config/env";

export const AuthController = {
  /**
   * GET /api/auth/github
   * Redirect the browser to GitHub's OAuth authorization page.
   */
  redirectToGitHub(_req: Request, res: Response) {
    const params = new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID,
      redirect_uri: env.GITHUB_CALLBACK_URL,
      scope: "read:user user:email repo",
    });
    res.redirect(`https://github.com/login/oauth/authorize?${params}`);
  },

  /**
   * GET /api/auth/github/callback
   * Exchange the OAuth code for a GitHub access token, upsert the user,
   * and redirect back to the frontend with a JWT.
   */
  async handleCallback(req: Request, res: Response) {
    const code = req.query.code as string;
    if (!code) throw createError(400, "Missing OAuth code");

    // Exchange code for GitHub access token
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: env.GITHUB_CALLBACK_URL,
      }),
    });

    const tokenData = (await tokenRes.json()) as { access_token?: string; error?: string };
    if (!tokenData.access_token) {
      throw createError(401, `GitHub OAuth error: ${tokenData.error ?? "unknown"}`);
    }

    // Fetch GitHub user profile
    const profileRes = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/vnd.github.v3+json",
      },
    });
    const ghUser = (await profileRes.json()) as {
      id: number;
      login: string;
      avatar_url: string;
    };

    // Upsert the user in the database
    const existingUsers = await db
      .select()
      .from(users)
      .where(eq(users.githubId, ghUser.id))
      .limit(1);

    let user = existingUsers[0];

    if (!user) {
      const newUser = {
        id: generateId(),
        githubId: ghUser.id,
        username: ghUser.login,
        avatarUrl: ghUser.avatar_url,
        role: null,
        githubAccessToken: tokenData.access_token,
        createdAt: now(),
        updatedAt: now(),
      };
      await db.insert(users).values(newUser);
      user = newUser as typeof user;
    } else {
      await db
        .update(users)
        .set({
          username: ghUser.login,
          avatarUrl: ghUser.avatar_url,
          githubAccessToken: tokenData.access_token,
          updatedAt: now(),
        })
        .where(eq(users.id, user.id));
      user = { ...user, username: ghUser.login, avatarUrl: ghUser.avatar_url };
    }

    const token = createJwtToken(user.id, user.role);

    // Redirect to frontend with JWT
    res.redirect(
      `${env.FRONTEND_URL}/auth/callback?token=${encodeURIComponent(token)}&needsRole=${!user.role}`
    );
  },

  /**
   * GET /api/auth/me
   * Return the authenticated user's profile.
   */
  async me(req: Request, res: Response) {
    res.json({ user: req.user });
  },

  /**
   * POST /api/auth/select-role
   * Body: { role: "MAINTAINER" | "CONTRIBUTOR" }
   */
  async selectRole(req: Request, res: Response) {
    const { role } = req.body as { role?: string };
    if (!role || !["MAINTAINER", "CONTRIBUTOR"].includes(role)) {
      throw createError(400, 'role must be "MAINTAINER" or "CONTRIBUTOR"');
    }

    await db
      .update(users)
      .set({ role, updatedAt: now() })
      .where(eq(users.id, req.user!.id));

    const token = createJwtToken(req.user!.id, role);
    res.json({ message: "Role updated", role, token });
  },
};
