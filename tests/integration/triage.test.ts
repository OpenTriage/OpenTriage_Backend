/**
 * Integration tests for /api/triage routes
 */

process.env.JWT_SECRET = "test-super-secret-key-32-chars!!";
process.env.GITHUB_CLIENT_ID = "test-id";
process.env.GITHUB_CLIENT_SECRET = "test-secret";
process.env.OPENROUTER_API_KEY = "test-openrouter-key";
process.env.AI_ENGINE_URL = "http://localhost:7860";

import { setupTestDb, teardownTestDb, testDb } from "../helpers/db";
import { getAuthRequest, getRequest } from "../helpers/request";
import { createJwtToken } from "../../src/lib/auth";
import { users, repositories, issues } from "../../src/db/schema";
import { now, generateId } from "../../src/lib/utils";

// Mock fetch to avoid real HTTP calls to OpenRouter + AI Engine
global.fetch = jest.fn();

const mockFetch = global.fetch as jest.Mock;

const seedUser = {
  id: "triage-user-1",
  githubId: 9001,
  username: "triageuser",
  avatarUrl: "https://example.com/avatar.png",
  role: "MAINTAINER",
  githubAccessToken: "gho_test",
  createdAt: now(),
  updatedAt: now(),
};

const seedRepo = {
  id: "repo-1",
  githubRepoId: 555,
  name: "my-repo",
  owner: "triageuser",
  userId: seedUser.id,
  addedByUser: true,
  createdAt: now(),
};

const seedIssue = {
  id: "issue-1",
  githubIssueId: 100,
  number: 1,
  title: "App crashes on startup",
  body: "Error: Cannot read properties of undefined",
  bodySummary: "Error: Cannot read properties",
  authorName: "reporter",
  repoId: "repo-1",
  repoName: "my-repo",
  owner: "triageuser",
  repo: "my-repo",
  htmlUrl: "https://github.com/triageuser/my-repo/issues/1",
  state: "open",
  isPR: false,
  createdAt: now(),
};

describe("POST /api/triage", () => {
  let token: string;

  beforeEach(async () => {
    await setupTestDb();
    await testDb().insert(users).values(seedUser);
    await testDb().insert(repositories).values(seedRepo);
    await testDb().insert(issues).values(seedIssue);
    token = createJwtToken(seedUser.id, seedUser.role);
  });

  afterEach(async () => {
    await teardownTestDb();
    jest.clearAllMocks();
  });

  it("returns 401 without authentication", async () => {
    const res = await getRequest().post("/api/triage").send({ issueId: "issue-1" });
    expect(res.status).toBe(401);
  });

  it("returns 400 when issueId is missing", async () => {
    const res = await getAuthRequest(token).post("/api/triage").send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toContain("issueId");
  });

  it("returns 404 for a non-existent issue", async () => {
    const res = await getAuthRequest(token)
      .post("/api/triage")
      .send({ issueId: "does-not-exist" });
    expect(res.status).toBe(404);
  });

  it("classifies an issue and returns triage data", async () => {
    // Mock RAG engine call (returns empty — non-fatal)
    mockFetch
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        text: async () => "unavailable",
      })
      // Mock OpenRouter classification response
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  classification: "BUG",
                  sentiment: "NEGATIVE",
                  summary: "App crashes on startup due to undefined property",
                  suggestedLabel: "bug",
                  confidence: 0.92,
                }),
              },
            },
          ],
        }),
      });

    const res = await getAuthRequest(token)
      .post("/api/triage")
      .send({ issueId: seedIssue.id });

    expect(res.status).toBe(201);
    expect(res.body.triage.classification).toBe("BUG");
    expect(res.body.triage.sentiment).toBe("NEGATIVE");
    expect(res.body.triage.suggestedLabel).toBe("bug");
    expect(res.body.triage.issueId).toBe(seedIssue.id);
  });

  it("returns existing triage if already classified", async () => {
    // First classification
    mockFetch
      .mockResolvedValueOnce({ ok: false, status: 503, text: async () => "" })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: JSON.stringify({ classification: "BUG", sentiment: "NEUTRAL", summary: "bug", suggestedLabel: "bug", confidence: 0.8 }) } }],
        }),
      });

    await getAuthRequest(token).post("/api/triage").send({ issueId: seedIssue.id });

    // Second classification — should return cached result without calling AI
    const res = await getAuthRequest(token)
      .post("/api/triage")
      .send({ issueId: seedIssue.id });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Issue already triaged");
  });
});

describe("GET /api/triage", () => {
  let token: string;

  beforeEach(async () => {
    await setupTestDb();
    await testDb().insert(users).values(seedUser);
    token = createJwtToken(seedUser.id, seedUser.role);
  });

  afterEach(async () => {
    await teardownTestDb();
  });

  it("returns 400 when issueId is missing", async () => {
    const res = await getAuthRequest(token).get("/api/triage");
    expect(res.status).toBe(400);
  });

  it("returns 404 for untriaged issue", async () => {
    const res = await getAuthRequest(token).get("/api/triage?issueId=no-such-issue");
    expect(res.status).toBe(404);
  });
});
