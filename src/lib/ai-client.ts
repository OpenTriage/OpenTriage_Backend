/**
 * AI Engine Client
 *
 * Typed proxy to the external Python AI Engine microservice.
 * All AI-related calls (triage, RAG, mentor-match, hype) should go through
 * this module so timeout and error handling are consistent.
 */

import { env } from "../config/env";

export interface AIResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * POST a JSON body to an AI Engine endpoint and return a typed response.
 *
 * @param endpoint  Path relative to AI_ENGINE_URL (e.g. "/triage")
 * @param body      Request body to JSON-serialise
 * @param options   Optional timeout (ms) and passthrough auth token
 */
export async function callAIEngine<T = unknown>(
  endpoint: string,
  body: object,
  options?: { timeout?: number; token?: string }
): Promise<AIResponse<T>> {
  const url = `${env.AI_ENGINE_URL}${endpoint}`;
  const timeoutMs = options?.timeout ?? 30_000;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (env.AI_ENGINE_API_KEY) headers["X-API-Key"] = env.AI_ENGINE_API_KEY;
  if (options?.token) headers["Authorization"] = `Bearer ${options.token}`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[AI Engine] ${response.status} on ${endpoint}:`, errorText);

      if (response.status === 401) {
        return { success: false, error: "Authentication failed with AI engine." };
      }
      if (response.status === 502 || response.status === 503) {
        return { success: false, error: `AI service unavailable (${response.status}).` };
      }
      return { success: false, error: `AI Engine error ${response.status}: ${errorText}` };
    }

    const data = (await response.json()) as T;
    return { success: true, data };
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof Error && err.name === "AbortError") {
      return { success: false, error: `AI Engine request timed out after ${timeoutMs}ms` };
    }
    return { success: false, error: `Failed to reach AI Engine: ${String(err)}` };
  }
}

// ---------------------------------------------------------------------------
// Pre-configured helpers for common AI operations
// ---------------------------------------------------------------------------

export const aiClient = {
  /** Classify a GitHub issue using the AI Engine's /triage endpoint. */
  triageIssue: (issue: {
    title: string;
    body?: string;
    authorName?: string;
    isPR?: boolean;
  }) =>
    callAIEngine("/triage", {
      title: issue.title,
      body: issue.body ?? "",
      authorName: issue.authorName ?? "unknown",
      isPR: issue.isPR ?? false,
    }),

  /** Send a chat message (optionally with history and context). */
  chat: (
    message: string,
    history?: { role: string; content: string }[],
    context?: object
  ) => callAIEngine("/chat", { message, history, context }),

  /** Query the RAG index for a given repository. */
  ragQuery: (question: string, repoName?: string, topK = 5) =>
    callAIEngine("/rag/chat", { question, repo_name: repoName, top_k: topK }),

  /** Index a repository into the RAG store. */
  ragIndex: (repoName: string, githubAccessToken?: string) =>
    callAIEngine("/rag/index", { repo_name: repoName, github_access_token: githubAccessToken }),

  /** Search the RAG store without conversational context. */
  ragSearch: (query: string, repoName?: string, limit = 10) =>
    callAIEngine("/rag/search", { query, repo_name: repoName, limit }),

  /** Find mentor matches for a given user. */
  findMentorMatches: (userId: string, username: string, limit = 5) =>
    callAIEngine("/mentor-match", { user_id: userId, username, limit }),

  /** Generate a celebratory PR "hype" message. */
  generateHype: (pr: {
    title: string;
    body?: string;
    filesChanged?: string[];
    additions?: number;
    deletions?: number;
  }) =>
    callAIEngine("/hype", {
      pr_title: pr.title,
      pr_body: pr.body ?? "",
      files_changed: pr.filesChanged ?? [],
      additions: pr.additions ?? 0,
      deletions: pr.deletions ?? 0,
    }),
};
