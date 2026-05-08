import type { Request, Response } from "express";
import { getReplicaStatus } from "../db/client";

export const HealthController = {
  /**
   * GET /api/health
   * Returns server uptime and DB replica status.
   */
  async check(_req: Request, res: Response) {
    const replica = await getReplicaStatus();
    res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      db: replica,
    });
  },
};
