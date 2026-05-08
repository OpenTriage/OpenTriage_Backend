import type { Request, Response } from "express";
import { aiClient } from "../lib/ai-client";
import { createError } from "../middleware/errorHandler";

export const RagController = {
  /**
   * POST /api/rag/index
   * Body: { repoName: string }
   * Index a repository into the RAG store (proxied to the AI Engine).
   */
  async index(req: Request, res: Response) {
    const { repoName } = req.body as { repoName?: string };
    if (!repoName) throw createError(400, "repoName is required");

    const result = await aiClient.ragIndex(repoName, req.user?.githubAccessToken ?? undefined);

    if (!result.success) {
      throw createError(502, result.error ?? "RAG index failed");
    }

    res.json({ message: "Repository indexed", data: result.data });
  },

  /**
   * POST /api/rag/chat
   * Body: { question: string, repoName?: string, topK?: number }
   */
  async chat(req: Request, res: Response) {
    const { question, repoName, topK } = req.body as Record<string, any>;
    if (!question) throw createError(400, "question is required");

    const result = await aiClient.ragQuery(question, repoName, topK ?? 5);

    if (!result.success) {
      throw createError(502, result.error ?? "RAG query failed");
    }

    res.json(result.data);
  },

  /**
   * POST /api/rag/search
   * Body: { query: string, repoName?: string, limit?: number }
   */
  async search(req: Request, res: Response) {
    const { query, repoName, limit } = req.body as Record<string, any>;
    if (!query) throw createError(400, "query is required");

    const result = await aiClient.ragSearch(query, repoName, limit ?? 10);

    if (!result.success) {
      throw createError(502, result.error ?? "RAG search failed");
    }

    res.json(result.data);
  },
};
