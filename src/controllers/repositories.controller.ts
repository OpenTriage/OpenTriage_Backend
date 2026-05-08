import type { Request, Response } from "express";
import { db } from "../db/client";
import { repositories, issues, userRepositories } from "../db/schema";
import { eq, and, desc } from "drizzle-orm";
import { generateId, now } from "../lib/utils";
import { createError } from "../middleware/errorHandler";
import { createGitHubClient, fetchRepository } from "../lib/github-client";

export const RepositoriesController = {
  /**
   * GET /api/repositories
   * Returns repositories tracked by the authenticated user.
   */
  async list(req: Request, res: Response) {
    const repos = await db
      .select()
      .from(repositories)
      .where(eq(repositories.userId, req.user!.id))
      .orderBy(desc(repositories.createdAt));

    res.json({ repositories: repos, total: repos.length });
  },

  /**
   * POST /api/repositories
   * Body: { owner: string; repo: string }
   * MAINTAINER only — add a repository to track.
   */
  async add(req: Request, res: Response) {
    const { owner, repo } = req.body as { owner?: string; repo?: string };
    if (!owner || !repo) throw createError(400, "owner and repo are required");

    if (!req.user?.githubAccessToken) {
      throw createError(422, "GitHub access token not available");
    }

    // Verify repo exists on GitHub
    const octokit = createGitHubClient(req.user.githubAccessToken);
    const ghRepo = await fetchRepository(octokit, owner, repo);

    // Prevent duplicates
    const existing = await db
      .select()
      .from(repositories)
      .where(
        and(
          eq(repositories.userId, req.user.id),
          eq(repositories.githubRepoId, ghRepo.id)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      return res.json({ message: "Repository already tracked", repository: existing[0] });
    }

    const newRepo = {
      id: generateId(),
      githubRepoId: ghRepo.id,
      name: ghRepo.name,
      owner: ghRepo.owner.login,
      userId: req.user.id,
      addedByUser: true,
      createdAt: now(),
    };

    await db.insert(repositories).values(newRepo);
    res.status(201).json({ message: "Repository added", repository: newRepo });
  },

  /**
   * DELETE /api/repositories/:id
   * MAINTAINER only — stop tracking a repository.
   */
  async remove(req: Request, res: Response) {
    const [repo] = await db
      .select()
      .from(repositories)
      .where(
        and(eq(repositories.id, req.params.id as string), eq(repositories.userId, req.user!.id))
      )
      .limit(1);

    if (!repo) throw createError(404, "Repository not found");

    await db.delete(repositories).where(eq(repositories.id, req.params.id as string));
    res.json({ message: "Repository removed" });
  },

  /**
   * GET /api/repositories/contributor
   * Returns repositories available to the current contributor.
   */
  async listForContributor(req: Request, res: Response) {
    // Contributors see all maintainer-added repos (cross-user)
    const repos = await db
      .select()
      .from(repositories)
      .where(eq(repositories.addedByUser, true))
      .orderBy(desc(repositories.createdAt))
      .limit(50);

    res.json({ repositories: repos, total: repos.length });
  },
};
