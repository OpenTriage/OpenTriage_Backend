import { Router } from "express";
import { SyncController } from "../controllers/sync.controller";
import { authenticate } from "../middleware/authenticate";

export const syncRouter = Router();

/** POST /api/sync           — trigger a data sync for the current user */
syncRouter.post("/", authenticate, SyncController.trigger);

/** GET  /api/sync/status    — get replica sync status */
syncRouter.get("/status", authenticate, SyncController.status);
