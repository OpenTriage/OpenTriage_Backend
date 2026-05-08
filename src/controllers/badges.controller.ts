import type { Request, Response } from "express";
import { db } from "../db/client";
import { trophies } from "../db/schema";
import { eq, desc } from "drizzle-orm";
import { createError } from "../middleware/errorHandler";

export const BadgesController = {
  /**
   * GET /api/badges
   * Returns all trophies earned by the current user.
   */
  async list(req: Request, res: Response) {
    const userTrophies = await db
      .select()
      .from(trophies)
      .where(eq(trophies.userId, req.user!.id))
      .orderBy(desc(trophies.awardedAt));

    res.json({ trophies: userTrophies, total: userTrophies.length });
  },

  /**
   * GET /api/badges/:userId
   * Returns public trophies for any user.
   */
  async getByUser(req: Request, res: Response) {
    const userTrophies = await db
      .select()
      .from(trophies)
      .where(eq(trophies.userId, req.params.userId as string))
      .orderBy(desc(trophies.awardedAt));

    // Filter to public only unless the user is viewing their own trophies
    const visible =
      req.params.userId as string === req.user!.id
        ? userTrophies
        : userTrophies.filter((t) => t.isPublic);

    res.json({ trophies: visible, total: visible.length });
  },
};
