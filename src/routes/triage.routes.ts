import { Router } from "express";
import { TriageController } from "../controllers/triage.controller";
import { authenticate } from "../middleware/authenticate";

export const triageRouter = Router();

/** POST /api/triage      — classify an issue with AI */
triageRouter.post("/", authenticate, TriageController.classify);

/** GET  /api/triage      — fetch triage result for ?issueId=<id> */
triageRouter.get("/", authenticate, TriageController.getByIssue);
