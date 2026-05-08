/**
 * Integration tests for /api/issues routes
 */

process.env.JWT_SECRET = "test-super-secret-key-32-chars!!";
process.env.GITHUB_CLIENT_ID = "test-id";
process.env.GITHUB_CLIENT_SECRET = "test-secret";

import { setupTestDb, teardownTestDb, testDb } from "../helpers/db";
import { getAuthRequest, getRequest } from "../helpers/request";
import { createJwtToken } from "../../src/lib/auth";
import { users, repositories, issues } from "../../src/db/schema";
import { now } from "../../src/lib/utils";

const seedUser = {
  id: "issues-user-1",
  githubId: 8001,
  username: "issuesuser",
  avatarUrl: "https://example.com/avatar.png",
  role: "MAINTAINER",
  githubAccessToken: "gho_test",
  createdAt: now(),
  updatedAt: now(),
};

const seedRepo = {
  id: "issues-repo-1",
  githubRepoId: 888,
  name: "test-repo",
  owner: "issuesuser",
  userId: seedUser.id,
  addedByUser: true,
  createdAt: now(),
};

const seedIssues = [
  {
    id: "issue-open-1",
    githubIssueId: 1,
    number: 1,
    title: "Open Bug",
    authorName: "reporter1",
    repoId: "issues-repo-1",
    repoName: "test-repo",
    state: "open",
    isPR: false,
    createdAt: now(),
  },
  {
    id: "issue-open-2",
    githubIssueId: 2,
    number: 2,
    title: "Open Feature",
    authorName: "reporter2",
    repoId: "issues-repo-1",
    repoName: "test-repo",
    state: "open",
    isPR: false,
    createdAt: now(),
  },
  {
    id: "issue-closed-1",
    githubIssueId: 3,
    number: 3,
    title: "Closed Bug",
    authorName: "reporter1",
    repoId: "issues-repo-1",
    repoName: "test-repo",
    state: "closed",
    isPR: false,
    createdAt: now(),
  },
];

describe("GET /api/issues", () => {
  let token: string;

  beforeEach(async () => {
    await setupTestDb();
    await testDb().insert(users).values(seedUser);
    await testDb().insert(repositories).values(seedRepo);
    await testDb().insert(issues).values(seedIssues);
    token = createJwtToken(seedUser.id, seedUser.role);
  });

  afterEach(async () => {
    await teardownTestDb();
  });

  it("returns 401 without token", async () => {
    const res = await getRequest().get("/api/issues");
    expect(res.status).toBe(401);
  });

  it("returns all issues for an authenticated user", async () => {
    const res = await getAuthRequest(token).get("/api/issues");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.issues)).toBe(true);
    expect(res.body.issues).toHaveLength(3);
  });

  it("filters by state=open", async () => {
    const res = await getAuthRequest(token).get("/api/issues?state=open");
    expect(res.status).toBe(200);
    expect(res.body.issues.every((i: any) => i.state === "open")).toBe(true);
    expect(res.body.issues).toHaveLength(2);
  });

  it("filters by state=closed", async () => {
    const res = await getAuthRequest(token).get("/api/issues?state=closed");
    expect(res.status).toBe(200);
    expect(res.body.issues).toHaveLength(1);
    expect(res.body.issues[0].title).toBe("Closed Bug");
  });

  it("filters by repoId", async () => {
    const res = await getAuthRequest(token).get("/api/issues?repoId=issues-repo-1");
    expect(res.status).toBe(200);
    expect(res.body.issues).toHaveLength(3);
  });
});

describe("GET /api/issues/:id", () => {
  let token: string;

  beforeEach(async () => {
    await setupTestDb();
    await testDb().insert(users).values(seedUser);
    await testDb().insert(repositories).values(seedRepo);
    await testDb().insert(issues).values(seedIssues);
    token = createJwtToken(seedUser.id, seedUser.role);
  });

  afterEach(async () => {
    await teardownTestDb();
  });

  it("returns a single issue by ID", async () => {
    const res = await getAuthRequest(token).get("/api/issues/issue-open-1");
    expect(res.status).toBe(200);
    expect(res.body.id).toBe("issue-open-1");
    expect(res.body.title).toBe("Open Bug");
  });

  it("returns 404 for a non-existent ID", async () => {
    const res = await getAuthRequest(token).get("/api/issues/does-not-exist");
    expect(res.status).toBe(404);
  });
});

describe("POST /api/issues/reply", () => {
  let token: string;

  beforeEach(async () => {
    await setupTestDb();
    await testDb().insert(users).values(seedUser);
    await testDb().insert(repositories).values(seedRepo);
    await testDb().insert(issues).values(seedIssues);
    token = createJwtToken(seedUser.id, seedUser.role);
  });

  afterEach(async () => {
    await teardownTestDb();
  });

  it("returns 400 when body fields are missing", async () => {
    const res = await getAuthRequest(token).post("/api/issues/reply").send({ issueId: "issue-open-1" });
    expect(res.status).toBe(400);
  });
});
