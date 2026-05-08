import type { Request, Response } from "express";
import { db } from "../db/client";
import { trophies, users } from "../db/schema";
import { eq, desc, sql } from "drizzle-orm";

export const LeaderboardController = {
  /**
   * GET /api/leaderboard
   * Returns contributors ranked by trophy count.
   */
  async get(_req: Request, res: Response) {
    // Aggregate trophy count per user
    const rows = await db
      .select({
        userId: trophies.userId,
        username: trophies.username,
        trophyCount: sql<number>`count(*)`.as("trophy_count"),
      })
      .from(trophies)
      .groupBy(trophies.userId, trophies.username)
      .orderBy(desc(sql`trophy_count`))
      .limit(50);

    res.json({ leaderboard: rows, total: rows.length });
  },
};
