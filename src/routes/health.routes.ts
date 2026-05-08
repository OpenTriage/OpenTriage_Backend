import { Router } from "express";
import { HealthController } from "../controllers/health.controller";

export const healthRouter = Router();

/** GET /api/health — public liveness probe */
healthRouter.get("/", HealthController.check);
