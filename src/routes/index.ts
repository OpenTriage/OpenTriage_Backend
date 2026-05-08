/**
 * Master Router
 *
 * Mounts all domain routers under /api.
 * Add new domain routers here as the API grows.
 */

import { Router } from "express";

import { healthRouter } from "./health.routes";
import { authRouter } from "./auth.routes";
import { triageRouter } from "./triage.routes";
import { issuesRouter } from "./issues.routes";
import { repositoriesRouter } from "./repositories.routes";
import { profileRouter } from "./profile.routes";
import { mentorRouter } from "./mentor.routes";
import { messagesRouter } from "./messages.routes";
import { chatRouter } from "./chat.routes";
import { badgesRouter } from "./badges.routes";
import { leaderboardRouter } from "./leaderboard.routes";
import { ragRouter } from "./rag.routes";
import { agentRouter } from "./agent.routes";
import { syncRouter } from "./sync.routes";
import { userRouter } from "./user.routes";

export const router = Router();

router.use("/health",       healthRouter);
router.use("/auth",         authRouter);
router.use("/triage",       triageRouter);
router.use("/issues",       issuesRouter);
router.use("/repositories", repositoriesRouter);
router.use("/profile",      profileRouter);
router.use("/mentor",       mentorRouter);
router.use("/messages",     messagesRouter);
router.use("/chat",         chatRouter);
router.use("/badges",       badgesRouter);
router.use("/leaderboard",  leaderboardRouter);
router.use("/rag",          ragRouter);
router.use("/agent",        agentRouter);
router.use("/sync",         syncRouter);
router.use("/user",         userRouter);
