import type { Request, Response } from "express";
import { db } from "../db/client";
import { issues, triageData } from "../db/schema";
import { eq } from "drizzle-orm";
import { generateId, now } from "../lib/utils";
import { aiClient } from "../lib/ai-client";
import { createError } from "../middleware/errorHandler";
import { env } from "../config/env";

const CLASSIFICATIONS = [
  "CRITICAL_BUG", "BUG", "FEATURE_REQUEST", "QUESTION",
  "DOCS", "DUPLICATE", "NEEDS_INFO", "SPAM",
] as const;

const SENTIMENTS = ["POSITIVE", "NEUTRAL", "NEGATIVE", "FRUSTRATED"] as const;

export const TriageController = {
  /**
   * POST /api/triage
   * Body: { issueId: string }
   *
   * Classify a GitHub issue using OpenRouter + optional RAG context.
   * Auto-dispatches the Agent if the classification is CRITICAL_BUG.
   */
  async classify(req: Request, res: Response) {
    const { issueId } = req.body as { issueId?: string };
    if (!issueId) throw createError(400, "issueId is required");

    // 1. Fetch issue
    const [issue] = await db.select().from(issues).where(eq(issues.id, issueId)).limit(1);
    if (!issue) throw createError(404, "Issue not found");

    // 2. Return existing triage if already done
    const [existing] = await db
      .select()
      .from(triageData)
      .where(eq(triageData.issueId, issueId))
      .limit(1);

    if (existing) {
      return res.json({ message: "Issue already triaged", triage: existing });
    }

    // 3. Fetch optional RAG context for better classification
    let ragContext = "";
    let ragSources: any[] = [];

    if (issue.repoName) {
      try {
        const ragResult = await aiClient.ragQuery(
          `Context for ${issue.isPR ? "pull request" : "issue"}: "${issue.title}" ${issue.body?.slice(0, 500) ?? ""}`,
          issue.repoName,
          5
        );
        if (ragResult.success && ragResult.data) {
          const d = ragResult.data as any;
          ragContext = d.answer ?? "";
          ragSources = d.sources ?? [];
        }
      } catch {
        // Non-fatal — continue without RAG context
      }
    }

    // 4. Build enhanced prompt
    const prompt = `You are an expert GitHub ${issue.isPR ? "pull request" : "issue"} triaging assistant.

${ragContext ? `**Project Context:**\n${ragContext}\n\n---\n\n` : ""}
**${issue.isPR ? "Pull Request" : "Issue"} to Classify:**
Title: ${issue.title}
Body: ${issue.body ?? "(empty)"}
Author: ${issue.authorName}
Type: ${issue.isPR ? "Pull Request" : "Issue"}

Respond with valid JSON only:
{
  "classification": "BUG" | "CRITICAL_BUG" | "FEATURE_REQUEST" | "QUESTION" | "DOCS" | "DUPLICATE" | "NEEDS_INFO" | "SPAM",
  "sentiment": "POSITIVE" | "NEUTRAL" | "NEGATIVE" | "FRUSTRATED",
  "summary": "One-line summary",
  "suggestedLabel": "github-label-slug",
  "confidence": 0.0
}`;

    // 5. Call OpenRouter
    const openRouterRes = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "meta-llama/llama-3.3-70b-instruct:free",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 500,
        temperature: 0.3,
      }),
    });

    const aiData = await openRouterRes.json() as any;
    const aiContent: string = aiData.choices?.[0]?.message?.content ?? "{}";

    // 6. Parse AI response with safe fallbacks
    let classification: string = "NEEDS_INFO";
    let sentiment: string = "NEUTRAL";
    let summary: string = issue.title;
    let suggestedLabel: string = "needs-triage";
    let confidence = 0.5;

    try {
      const parsed = JSON.parse(aiContent);
      if (CLASSIFICATIONS.includes(parsed.classification)) classification = parsed.classification;
      if (SENTIMENTS.includes(parsed.sentiment)) sentiment = parsed.sentiment;
      summary = parsed.summary ?? issue.title;
      suggestedLabel = parsed.suggestedLabel ?? "needs-triage";
      confidence = parsed.confidence ?? 0.5;
    } catch {
      console.warn("[Triage] Failed to parse AI response:", aiContent);
    }

    // 7. Estimate bug risk for PRs
    let bugRiskScore: number | null = null;
    if (issue.isPR) {
      bugRiskScore =
        classification === "CRITICAL_BUG" ? 9
        : classification === "BUG" ? 6
        : Math.max(3, Math.floor((1 - confidence) * 5));
    }

    // 8. Persist triage data
    const triage = {
      id: generateId(),
      issueId,
      classification,
      summary,
      suggestedLabel,
      sentiment,
      bugRiskScore,
      toxicityFlag: false,
      analyzedAt: now(),
    };
    await db.insert(triageData).values(triage);

    // 9. Auto-dispatch agent for CRITICAL_BUG (fire-and-forget)
    let agentDispatched = false;
    if (
      classification === "CRITICAL_BUG" &&
      req.user?.githubAccessToken &&
      issue.owner &&
      issue.repo
    ) {
      const baseUrl = env.NEXTAUTH_URL;
      fetch(`${baseUrl}/api/agent/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: req.headers.authorization ?? "",
        },
        body: JSON.stringify({
          owner: issue.owner,
          repo: issue.repo,
          issueNumber: issue.isPR ? undefined : issue.number,
          prNumber: issue.isPR ? issue.number : undefined,
          goalType: issue.isPR ? "bug_hunt" : "issue_triage",
          sessionId: `auto-${issueId}-${Date.now()}`,
        }),
      }).catch((err) => console.error("[Triage] Agent dispatch failed:", err.message));
      agentDispatched = true;
    }

    res.status(201).json({ message: "Issue triaged successfully", triage, ragSources, agentDispatched });
  },

  /**
   * GET /api/triage?issueId=<id>
   * Retrieve an existing triage result.
   */
  async getByIssue(req: Request, res: Response) {
    const issueId = req.query.issueId as string | undefined;
    if (!issueId) throw createError(400, "issueId query parameter is required");

    const [record] = await db
      .select()
      .from(triageData)
      .where(eq(triageData.issueId, issueId))
      .limit(1);

    if (!record) throw createError(404, "Triage data not found");
    res.json(record);
  },
};
