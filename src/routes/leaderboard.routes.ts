import { Router } from "express";
import { LeaderboardController } from "../controllers/leaderboard.controller";
import { authenticate } from "../middleware/authenticate";

export const leaderboardRouter = Router();

/** GET /api/leaderboard       — global contributor leaderboard */
leaderboardRouter.get("/", authenticate, LeaderboardController.get);
