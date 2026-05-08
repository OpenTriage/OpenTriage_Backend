import type { Request, Response } from "express";
import { syncReplica, getReplicaStatus } from "../db/client";

export const SyncController = {
  /**
   * POST /api/sync
   * Manually trigger a Turso replica sync for the current user.
   */
  async trigger(_req: Request, res: Response) {
    await syncReplica();
    res.json({ message: "Sync triggered successfully", timestamp: new Date().toISOString() });
  },

  /**
   * GET /api/sync/status
   * Returns the current replica sync status.
   */
  async status(_req: Request, res: Response) {
    const status = await getReplicaStatus();
    res.json(status);
  },
};
