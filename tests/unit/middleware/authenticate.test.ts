/**
 * Unit tests for src/middleware/authenticate.ts
 */

process.env.JWT_SECRET = "test-super-secret-key-32-chars!!";
process.env.GITHUB_CLIENT_ID = "test-id";
process.env.GITHUB_CLIENT_SECRET = "test-secret";

import { Request, Response, NextFunction } from "express";
import { authenticate } from "../../../src/middleware/authenticate";
import { createJwtToken } from "../../../src/lib/auth";
import { __setDb, __resetDb } from "../../../src/db/client";
import * as drizzle from "drizzle-orm";

// Mock the DB to avoid real connections in unit tests
jest.mock("../../../src/db/client", () => ({
  db: {
    select: jest.fn(),
  },
  __setDb: jest.fn(),
  __resetDb: jest.fn(),
}));

const mockDb = require("../../../src/db/client").db;

function makeReq(overrides: Partial<Request> = {}): Request {
  return {
    headers: {},
    query: {},
    ...overrides,
  } as unknown as Request;
}

function makeRes(): { res: Response; status: jest.Mock; json: jest.Mock } {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const res = { status, json } as unknown as Response;
  return { res, status, json };
}

describe("authenticate middleware", () => {
  const next: NextFunction = jest.fn();

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("returns 401 when no token is provided", async () => {
    const req = makeReq();
    const { res, status } = makeRes();

    await authenticate(req, res, next);

    expect(status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 401 for an invalid token", async () => {
    const req = makeReq({ headers: { authorization: "Bearer bad.token.here" } });
    const { res, status } = makeRes();

    await authenticate(req, res, next);

    expect(status).toHaveBeenCalledWith(401);
  });

  it("returns 401 when user is not found in DB", async () => {
    const token = createJwtToken("ghost-user", null);
    const req = makeReq({ headers: { authorization: `Bearer ${token}` } });
    const { res, status } = makeRes();

    // Mock DB to return empty array
    mockDb.select.mockReturnValue({
      from: jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({
          limit: jest.fn().mockResolvedValue([]),
        }),
      }),
    });

    await authenticate(req, res, next);

    expect(status).toHaveBeenCalledWith(401);
  });

  it("attaches user to req and calls next() on success", async () => {
    const fakeUser = {
      id: "user-1",
      githubId: 99,
      username: "testuser",
      avatarUrl: "https://example.com/avatar.png",
      role: "MAINTAINER",
      githubAccessToken: "gh-token",
      createdAt: "2024-01-01T00:00:00.000Z",
      updatedAt: "2024-01-01T00:00:00.000Z",
    };

    const token = createJwtToken(fakeUser.id, fakeUser.role);
    const req = makeReq({ headers: { authorization: `Bearer ${token}` } });
    const { res } = makeRes();

    mockDb.select.mockReturnValue({
      from: jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({
          limit: jest.fn().mockResolvedValue([fakeUser]),
        }),
      }),
    });

    await authenticate(req, res, next);

    expect((req as any).user).toEqual(fakeUser);
    expect(next).toHaveBeenCalled();
  });

  it("reads token from query param when header is absent (SSE support)", async () => {
    const fakeUser = {
      id: "sse-user",
      githubId: 77,
      username: "sseuser",
      avatarUrl: "",
      role: null,
      githubAccessToken: null,
      createdAt: "2024-01-01T00:00:00.000Z",
      updatedAt: "2024-01-01T00:00:00.000Z",
    };

    const token = createJwtToken(fakeUser.id, null);
    const req = makeReq({ query: { token } });
    const { res } = makeRes();

    mockDb.select.mockReturnValue({
      from: jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({
          limit: jest.fn().mockResolvedValue([fakeUser]),
        }),
      }),
    });

    await authenticate(req, res, next);

    expect((req as any).user).toEqual(fakeUser);
    expect(next).toHaveBeenCalled();
  });
});
