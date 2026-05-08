/**
 * Unit tests for src/middleware/requireRole.ts
 */

process.env.JWT_SECRET = "test-super-secret-key-32-chars!!";
process.env.GITHUB_CLIENT_ID = "test-id";
process.env.GITHUB_CLIENT_SECRET = "test-secret";

import type { Request, Response, NextFunction } from "express";
import { requireRole } from "../../../src/middleware/requireRole";

function makeReq(user?: Partial<Request["user"]>): Request {
  return { user } as unknown as Request;
}

function makeRes() {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  return { res: { status, json } as unknown as Response, status, json };
}

describe("requireRole middleware", () => {
  const next = jest.fn() as NextFunction;

  afterEach(() => jest.clearAllMocks());

  it("returns 401 when req.user is not set", () => {
    const { res, status } = makeRes();
    requireRole("MAINTAINER")(makeReq(undefined), res, next);
    expect(status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 403 when user has wrong role", () => {
    const { res, status } = makeRes();
    const req = makeReq({ role: "CONTRIBUTOR" } as any);
    requireRole("MAINTAINER")(req, res, next);
    expect(status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("calls next() when user has the correct role", () => {
    const { res } = makeRes();
    const req = makeReq({ role: "MAINTAINER" } as any);
    requireRole("MAINTAINER")(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it("works for CONTRIBUTOR role", () => {
    const { res } = makeRes();
    const req = makeReq({ role: "CONTRIBUTOR" } as any);
    requireRole("CONTRIBUTOR")(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it("returns 403 when user has null role", () => {
    const { res, status } = makeRes();
    const req = makeReq({ role: null } as any);
    requireRole("MAINTAINER")(req, res, next);
    expect(status).toHaveBeenCalledWith(403);
  });
});
