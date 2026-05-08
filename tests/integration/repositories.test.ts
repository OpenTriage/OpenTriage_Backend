/**
 * Integration tests for /api/repositories routes
 */

process.env.JWT_SECRET = "test-super-secret-key-32-chars!!";
process.env.GITHUB_CLIENT_ID = "test-id";
process.env.GITHUB_CLIENT_SECRET = "test-secret";

import { setupTestDb, teardownTestDb, testDb } from "../helpers/db";
import { getAuthRequest, getRequest } from "../helpers/request";
import { createJwtToken } from "../../src/lib/auth";
import { users, repositories } from "../../src/db/schema";
import { now } from "../../src/lib/utils";

const maintainer = {
  id: "repo-user-maintainer",
  githubId: 7001,
  username: "maintaineruser",
  avatarUrl: "https://example.com/avatar.png",
  role: "MAINTAINER",
  githubAccessToken: "gho_test",
  createdAt: now(),
  updatedAt: now(),
};

const contributor = {
  id: "repo-user-contributor",
  githubId: 7002,
  username: "contributoruser",
  avatarUrl: "https://example.com/avatar.png",
  role: "CONTRIBUTOR",
  githubAccessToken: "gho_test_contrib",
  createdAt: now(),
  updatedAt: now(),
};

const seedRepo = {
  id: "seeded-repo-1",
  githubRepoId: 99001,
  name: "existing-repo",
  owner: "maintaineruser",
  userId: maintainer.id,
  addedByUser: true,
  createdAt: now(),
};

describe("GET /api/repositories", () => {
  let maintainerToken: string;

  beforeEach(async () => {
    await setupTestDb();
    await testDb().insert(users).values(maintainer);
    await testDb().insert(repositories).values(seedRepo);
    maintainerToken = createJwtToken(maintainer.id, maintainer.role);
  });

  afterEach(async () => {
    await teardownTestDb();
  });

  it("returns 401 without a token", async () => {
    const res = await getRequest().get("/api/repositories");
    expect(res.status).toBe(401);
  });

  it("returns the user's repositories", async () => {
    const res = await getAuthRequest(maintainerToken).get("/api/repositories");
    expect(res.status).toBe(200);
    expect(res.body.repositories).toHaveLength(1);
    expect(res.body.repositories[0].name).toBe("existing-repo");
  });

  it("returns empty array when user has no repos", async () => {
    await testDb().insert(users).values(contributor);
    const token = createJwtToken(contributor.id, contributor.role);
    const res = await getAuthRequest(token).get("/api/repositories");
    expect(res.status).toBe(200);
    expect(res.body.repositories).toHaveLength(0);
  });
});

describe("DELETE /api/repositories/:id", () => {
  let maintainerToken: string;
  let contributorToken: string;

  beforeEach(async () => {
    await setupTestDb();
    await testDb().insert(users).values([maintainer, contributor]);
    await testDb().insert(repositories).values(seedRepo);
    maintainerToken = createJwtToken(maintainer.id, "MAINTAINER");
    contributorToken = createJwtToken(contributor.id, "CONTRIBUTOR");
  });

  afterEach(async () => {
    await teardownTestDb();
  });

  it("returns 403 when a CONTRIBUTOR tries to delete", async () => {
    const res = await getAuthRequest(contributorToken).delete(
      `/api/repositories/${seedRepo.id}`
    );
    expect(res.status).toBe(403);
  });

  it("returns 404 when repo does not belong to the user", async () => {
    // Create another maintainer that doesn't own this repo
    const otherMaintainer = { ...maintainer, id: "other-maintainer", githubId: 7999 };
    await testDb().insert(users).values(otherMaintainer);
    const otherToken = createJwtToken(otherMaintainer.id, "MAINTAINER");

    const res = await getAuthRequest(otherToken).delete(
      `/api/repositories/${seedRepo.id}`
    );
    expect(res.status).toBe(404);
  });

  it("successfully deletes a repository as MAINTAINER", async () => {
    const res = await getAuthRequest(maintainerToken).delete(
      `/api/repositories/${seedRepo.id}`
    );
    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Repository removed");

    // Verify it's gone
    const listRes = await getAuthRequest(maintainerToken).get("/api/repositories");
    expect(listRes.body.repositories).toHaveLength(0);
  });
});

describe("GET /api/repositories/contributor", () => {
  let contributorToken: string;

  beforeEach(async () => {
    await setupTestDb();
    await testDb().insert(users).values([maintainer, contributor]);
    await testDb().insert(repositories).values(seedRepo);
    contributorToken = createJwtToken(contributor.id, "CONTRIBUTOR");
  });

  afterEach(async () => {
    await teardownTestDb();
  });

  it("returns maintainer-added repos to contributors", async () => {
    const res = await getAuthRequest(contributorToken).get(
      "/api/repositories/contributor"
    );
    expect(res.status).toBe(200);
    expect(res.body.repositories).toHaveLength(1);
    expect(res.body.repositories[0].name).toBe("existing-repo");
  });
});
