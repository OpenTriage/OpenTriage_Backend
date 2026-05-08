import type { Request, Response } from "express";
import { db } from "../db/client";
import { issues, triageData, repositories } from "../db/schema";
import { eq, and, desc } from "drizzle-orm";
import { createError } from "../middleware/errorHandler";
import { createGitHubClient, createIssueComment } from "../lib/github-client";

export const IssuesController = {
  /**
   * GET /api/issues
   * Query params: repoId?, state?, isPR?
   */
  async list(req: Request, res: Response) {
    const { repoId, state, isPR } = req.query as Record<string, string | undefined>;

    let query = db
      .select({
        id: issues.id,
        number: issues.number,
        title: issues.title,
        bodySummary: issues.bodySummary,
        authorName: issues.authorName,
        repoName: issues.repoName,
        state: issues.state,
        isPR: issues.isPR,
        htmlUrl: issues.htmlUrl,
        createdAt: issues.createdAt,
        updatedAt: issues.updatedAt,
      })
      .from(issues);

    // Apply optional filters
    const conditions = [];
    if (repoId) conditions.push(eq(issues.repoId, repoId));
    if (state) conditions.push(eq(issues.state, state));
    if (isPR !== undefined) {
      conditions.push(eq(issues.isPR, isPR === "true"));
    }

    const results =
      conditions.length > 0
        ? await query.where(and(...conditions)).orderBy(desc(issues.createdAt)).limit(100)
        : await query.orderBy(desc(issues.createdAt)).limit(100);

    res.json({ issues: results, total: results.length });
  },

  /**
   * GET /api/issues/:id
   * Returns issue metadata (without full body for performance).
   */
  async getById(req: Request, res: Response) {
    const [issue] = await db
      .select()
      .from(issues)
      .where(eq(issues.id, req.params.id as string))
      .limit(1);

    if (!issue) throw createError(404, "Issue not found");
    res.json(issue);
  },

  /**
   * GET /api/issues/:id/details
   * Returns the full issue body — fetches from GitHub if not cached locally.
   */
  async getDetails(req: Request, res: Response) {
    const [issue] = await db
      .select()
      .from(issues)
      .where(eq(issues.id, req.params.id as string))
      .limit(1);

    if (!issue) throw createError(404, "Issue not found");
    if (issue.body) return res.json({ body: issue.body });

    // Fetch from GitHub if body not cached
    if (!req.user?.githubAccessToken || !issue.owner || !issue.repo) {
      throw createError(422, "Cannot fetch body: missing GitHub credentials or repo info");
    }

    const octokit = createGitHubClient(req.user.githubAccessToken);
    const ghIssue = await octokit.issues.get({
      owner: issue.owner,
      repo: issue.repo,
      issue_number: issue.number,
    });

    res.json({ body: ghIssue.data.body ?? "" });
  },

  /**
   * POST /api/issues/reply
   * Body: { issueId, body }
   * Post a GitHub comment on behalf of the authenticated user.
   */
  async reply(req: Request, res: Response) {
    const { issueId, body } = req.body as { issueId?: string; body?: string };
    if (!issueId || !body) throw createError(400, "issueId and body are required");

    const [issue] = await db.select().from(issues).where(eq(issues.id, issueId)).limit(1);
    if (!issue) throw createError(404, "Issue not found");
    if (!issue.owner || !issue.repo) throw createError(422, "Issue missing owner/repo");

    if (!req.user?.githubAccessToken) {
      throw createError(422, "GitHub access token not available");
    }

    const octokit = createGitHubClient(req.user.githubAccessToken);
    const comment = await createIssueComment(octokit, issue.owner, issue.repo, issue.number, body);
    res.status(201).json({ comment });
  },

  /**
   * POST /api/issues/save
   * Body: { issueId }
   * Placeholder — implementation depends on saved-issues table (extend as needed).
   */
  async save(req: Request, res: Response) {
    const { issueId } = req.body as { issueId?: string };
    if (!issueId) throw createError(400, "issueId is required");

    const [issue] = await db.select().from(issues).where(eq(issues.id, issueId)).limit(1);
    if (!issue) throw createError(404, "Issue not found");

    // TODO: insert into a user_saved_issues table (extend schema as needed)
    res.json({ message: "Issue saved", issueId });
  },
};
