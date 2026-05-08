import type { Request, Response } from "express";
import { db } from "../db/client";
import { users, profiles, trophies } from "../db/schema";
import { eq } from "drizzle-orm";
import { createError } from "../middleware/errorHandler";

export const UserController = {
  /**
   * GET /api/user/:username
   * Returns public info for any user by GitHub username.
   */
  async getByUsername(req: Request, res: Response) {
    const [user] = await db
      .select({
        id: users.id,
        username: users.username,
        avatarUrl: users.avatarUrl,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.username, req.params.username as string))
      .limit(1);

    if (!user) throw createError(404, "User not found");

    const [profile] = await db.select().from(profiles).where(eq(profiles.userId, user.id)).limit(1);
    const userTrophies = await db
      .select()
      .from(trophies)
      .where(eq(trophies.userId, user.id));

    res.json({
      user,
      profile: profile ?? null,
      trophies: userTrophies.filter((t) => t.isPublic),
    });
  },
};
