/**
 * Integration tests for GET /api/health
 */

// Set env vars before importing anything
process.env.JWT_SECRET = "test-super-secret-key-32-chars!!";
process.env.GITHUB_CLIENT_ID = "test-id";
process.env.GITHUB_CLIENT_SECRET = "test-secret";

import { setupTestDb, teardownTestDb } from "../helpers/db";
import { getRequest } from "../helpers/request";

// Mock the replica status so health check doesn't try to stat a real file
jest.mock("../../src/db/client", () => {
  const actual = jest.requireActual("../../src/db/client");
  return {
    ...actual,
    getReplicaStatus: jest.fn().mockResolvedValue({
      replicaPath: ":memory:",
      syncUrl: "not configured",
      syncIntervalSeconds: 60,
      initialised: true,
    }),
  };
});

describe("GET /api/health", () => {
  beforeEach(async () => {
    await setupTestDb();
  });

  afterEach(async () => {
    await teardownTestDb();
  });

  it("returns 200 with status ok", async () => {
    const res = await getRequest().get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  it("includes a timestamp", async () => {
    const res = await getRequest().get("/api/health");
    expect(typeof res.body.timestamp).toBe("string");
    expect(() => new Date(res.body.timestamp)).not.toThrow();
  });

  it("includes uptime as a number", async () => {
    const res = await getRequest().get("/api/health");
    expect(typeof res.body.uptime).toBe("number");
    expect(res.body.uptime).toBeGreaterThan(0);
  });

  it("includes db replica info", async () => {
    const res = await getRequest().get("/api/health");
    expect(res.body.db).toBeDefined();
    expect(res.body.db.replicaPath).toBe(":memory:");
  });
});

describe("404 handler", () => {
  it("returns 404 for unknown routes", async () => {
    const res = await getRequest().get("/api/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.error).toBe("Not Found");
  });

  it("returns 404 for non-API routes", async () => {
    const res = await getRequest().get("/totally-unknown");
    expect(res.status).toBe(404);
  });
});
