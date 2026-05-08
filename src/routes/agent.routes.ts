import { Router } from "express";
import { AgentController } from "../controllers/agent.controller";
import { authenticate } from "../middleware/authenticate";

export const agentRouter = Router();

/** POST /api/agent/analyze — dispatch the AI agent on an issue/PR */
agentRouter.post("/analyze", authenticate, AgentController.analyze);

/** GET  /api/agent/status/:sessionId — poll agent session status */
agentRouter.get("/status/:sessionId", authenticate, AgentController.status);
