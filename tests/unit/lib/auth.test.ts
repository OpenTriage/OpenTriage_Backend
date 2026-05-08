/**
 * Unit tests for src/lib/auth.ts
 */

// Set required env vars before any imports that trigger Zod validation
process.env.JWT_SECRET = "test-super-secret-key-32-chars!!";
process.env.GITHUB_CLIENT_ID = "test-id";
process.env.GITHUB_CLIENT_SECRET = "test-secret";

import { createJwtToken, verifyJwtToken, extractToken } from "../../../src/lib/auth";

describe("createJwtToken()", () => {
  it("returns a non-empty string", () => {
    const token = createJwtToken("user-123", "MAINTAINER");
    expect(typeof token).toBe("string");
    expect(token.split(".")).toHaveLength(3); // JWT format: header.payload.sig
  });

  it("embeds user_id and role in the payload", () => {
    const token = createJwtToken("user-abc", "CONTRIBUTOR");
    const payload = verifyJwtToken(token);
    expect(payload.user_id).toBe("user-abc");
    expect(payload.role).toBe("CONTRIBUTOR");
  });

  it("handles null role", () => {
    const token = createJwtToken("user-xyz", null);
    const payload = verifyJwtToken(token);
    expect(payload.role).toBeNull();
  });
});

describe("verifyJwtToken()", () => {
  it("verifies a valid token and returns payload", () => {
    const token = createJwtToken("user-1", "MAINTAINER");
    const payload = verifyJwtToken(token);
    expect(payload.user_id).toBe("user-1");
  });

  it("throws for a tampered token", () => {
    const token = createJwtToken("user-1", "MAINTAINER");
    const tampered = token.slice(0, -5) + "XXXXX";
    expect(() => verifyJwtToken(tampered)).toThrow("Invalid or expired token");
  });

  it("throws for a completely invalid string", () => {
    expect(() => verifyJwtToken("not.a.token")).toThrow("Invalid or expired token");
  });

  it("throws for an empty string", () => {
    expect(() => verifyJwtToken("")).toThrow();
  });
});

describe("extractToken()", () => {
  it("extracts token from Bearer header", () => {
    expect(extractToken("Bearer my-token-123", undefined)).toBe("my-token-123");
  });

  it("falls back to query param when header is missing", () => {
    expect(extractToken(undefined, "query-token")).toBe("query-token");
  });

  it("prefers header over query param", () => {
    expect(extractToken("Bearer header-token", "query-token")).toBe("header-token");
  });

  it("returns null when both are missing", () => {
    expect(extractToken(undefined, undefined)).toBeNull();
  });

  it("returns null for non-Bearer header", () => {
    expect(extractToken("Basic dXNlcjpwYXNz", undefined)).toBeNull();
  });
});
