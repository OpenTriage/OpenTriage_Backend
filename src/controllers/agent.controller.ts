import type { Request, Response } from "express";
import { createError } from "../middleware/errorHandler";
import { env } from "../config/env";

export const AgentController = {
  /**
   * POST /api/agent/analyze
   * Body: { owner, repo, issueNumber?, prNumber?, goalType, sessionId }
   * Dispatches the AI agent to analyse an issue or PR.
   * The agent communicates back via Socket.io on the "rag:<sessionId>" room.
   */
  async analyze(req: Request, res: Response) {
    const { owner, repo, issueNumber, prNumber, goalType, sessionId } = req.body as Record<string, any>;

    if (!owner || !repo || !goalType || !sessionId) {
      throw createError(400, "owner, repo, goalType, and sessionId are required");
    }

    if (!req.user?.githubAccessToken) {
      throw createError(422, "GitHub access token required for agent analysis");
    }

    // Forward to AI Engine
    const response = await fetch(`${env.AI_ENGINE_URL}/agent/analyze`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": env.AI_ENGINE_API_KEY ?? "",
      },
      body: JSON.stringify({
        owner,
        repo,
        issue_number: issueNumber,
        pr_number: prNumber,
        goal_type: goalType,
        session_id: sessionId,
        github_access_token: req.user.githubAccessToken,
      }),
      signal: AbortSignal.timeout(5_000), // Just fire-off, don't wait for full analysis
    }).catch(() => null);

    if (!response || !response.ok) {
      // Non-fatal — agent is best-effort
      return res.json({ started: false, message: "Agent engine unavailable" });
    }

    res.json({ started: true, sessionId });
  },

  /**
   * GET /api/agent/status/:sessionId
   * Poll the agent's current status.
   */
  async status(req: Request, res: Response) {
    const { sessionId } = req.params as { sessionId: string };

    const pending = (globalThis as any).__pendingGuidance as Map<string, any> | undefined;
    const isWaiting = pending?.has(sessionId) ?? false;

    res.json({
      sessionId,
      status: isWaiting ? "waiting_for_human" : "running",
    });
  },
};
