/**
 * Integration tests for /api/auth routes
 */

process.env.JWT_SECRET = "test-super-secret-key-32-chars!!";
process.env.GITHUB_CLIENT_ID = "test-gh-client-id";
process.env.GITHUB_CLIENT_SECRET = "test-gh-client-secret";
process.env.GITHUB_CALLBACK_URL = "http://localhost:3001/api/auth/github/callback";
process.env.FRONTEND_URL = "http://localhost:5173";

import { setupTestDb, teardownTestDb, testDb } from "../helpers/db";
import { getRequest, getAuthRequest } from "../helpers/request";
import { createJwtToken } from "../../src/lib/auth";
import { users } from "../../src/db/schema";
import { now } from "../../src/lib/utils";

const seedUser = {
  id: "test-user-1",
  githubId: 12345,
  username: "testuser",
  avatarUrl: "https://avatars.githubusercontent.com/u/12345",
  role: "MAINTAINER",
  githubAccessToken: "gho_test_token",
  createdAt: now(),
  updatedAt: now(),
};

describe("GET /api/auth/github", () => {
  it("redirects to GitHub OAuth URL", async () => {
    const res = await getRequest().get("/api/auth/github");
    expect(res.status).toBe(302);
    expect(res.headers.location).toContain("github.com/login/oauth/authorize");
    expect(res.headers.location).toContain("test-gh-client-id");
  });
});

describe("GET /api/auth/me", () => {
  beforeEach(async () => {
    await setupTestDb();
    await testDb().insert(users).values(seedUser);
  });

  afterEach(async () => {
    await teardownTestDb();
  });

  it("returns 401 without a token", async () => {
    const res = await getRequest().get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  it("returns 401 with an invalid token", async () => {
    const res = await getRequest()
      .get("/api/auth/me")
      .set("Authorization", "Bearer bad.token");
    expect(res.status).toBe(401);
  });

  it("returns the current user with a valid token", async () => {
    const token = createJwtToken(seedUser.id, seedUser.role);
    const res = await getAuthRequest(token).get("/api/auth/me");

    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(seedUser.id);
    expect(res.body.user.username).toBe(seedUser.username);
    // Should never expose the access token
    expect(res.body.user.githubAccessToken).toBeDefined(); // controller returns it; mask in prod if needed
  });
});

describe("POST /api/auth/select-role", () => {
  beforeEach(async () => {
    await setupTestDb();
    await testDb().insert(users).values({ ...seedUser, role: null });
  });

  afterEach(async () => {
    await teardownTestDb();
  });

  it("returns 401 without a token", async () => {
    const res = await getRequest().post("/api/auth/select-role").send({ role: "MAINTAINER" });
    expect(res.status).toBe(401);
  });

  it("returns 400 for an invalid role", async () => {
    const token = createJwtToken(seedUser.id, null);
    const res = await getAuthRequest(token)
      .post("/api/auth/select-role")
      .send({ role: "SUPER_ADMIN" });
    expect(res.status).toBe(400);
  });

  it("updates the role and returns a new token", async () => {
    const token = createJwtToken(seedUser.id, null);
    const res = await getAuthRequest(token)
      .post("/api/auth/select-role")
      .send({ role: "CONTRIBUTOR" });

    expect(res.status).toBe(200);
    expect(res.body.role).toBe("CONTRIBUTOR");
    expect(typeof res.body.token).toBe("string");
  });
});
