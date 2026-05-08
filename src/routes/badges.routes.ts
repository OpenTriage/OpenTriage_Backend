import { Router } from "express";
import { BadgesController } from "../controllers/badges.controller";
import { authenticate } from "../middleware/authenticate";

export const badgesRouter = Router();

/** GET /api/badges          — get trophies for current user */
badgesRouter.get("/", authenticate, BadgesController.list);

/** GET /api/badges/:userId  — get trophies for a specific user */
badgesRouter.get("/:userId", authenticate, BadgesController.getByUser);
