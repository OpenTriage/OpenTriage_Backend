/**
 * Unit tests for src/lib/utils.ts
 */

import { generateId, now, safeParseJson, truncate, sleep } from "../../../src/lib/utils";

// Set required env vars before any imports that call parseEnv()
process.env.JWT_SECRET = "test-secret-at-least-16-chars";
process.env.GITHUB_CLIENT_ID = "test-client-id";
process.env.GITHUB_CLIENT_SECRET = "test-client-secret";

describe("generateId()", () => {
  it("returns a non-empty string", () => {
    expect(typeof generateId()).toBe("string");
    expect(generateId().length).toBeGreaterThan(0);
  });

  it("returns a unique value on each call", () => {
    const ids = new Set(Array.from({ length: 100 }, generateId));
    expect(ids.size).toBe(100);
  });

  it("matches UUID v4 format", () => {
    const uuidV4Regex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    expect(generateId()).toMatch(uuidV4Regex);
  });
});

describe("now()", () => {
  it("returns a valid ISO 8601 string", () => {
    const result = now();
    expect(() => new Date(result)).not.toThrow();
    expect(new Date(result).toISOString()).toBe(result);
  });

  it("is close to the current time", () => {
    const before = Date.now();
    const result = now();
    const after = Date.now();
    const ts = new Date(result).getTime();
    expect(ts).toBeGreaterThanOrEqual(before);
    expect(ts).toBeLessThanOrEqual(after);
  });
});

describe("safeParseJson()", () => {
  it("parses valid JSON", () => {
    expect(safeParseJson('{"a":1}')).toEqual({ a: 1 });
    expect(safeParseJson("[1,2,3]")).toEqual([1, 2, 3]);
  });

  it("returns null for invalid JSON", () => {
    expect(safeParseJson("{bad json}")).toBeNull();
  });

  it("returns null for null/undefined/empty input", () => {
    expect(safeParseJson(null)).toBeNull();
    expect(safeParseJson(undefined)).toBeNull();
    expect(safeParseJson("")).toBeNull();
  });
});

describe("truncate()", () => {
  it("returns the original string when within limit", () => {
    expect(truncate("hello", 10)).toBe("hello");
  });

  it("truncates and appends ellipsis when over limit", () => {
    const result = truncate("hello world", 5);
    expect(result).toBe("hello…");
    expect(result.length).toBe(6); // 5 chars + "…"
  });

  it("handles exact length boundary", () => {
    expect(truncate("exact", 5)).toBe("exact");
  });
});

describe("sleep()", () => {
  it("resolves after at least the given delay", async () => {
    const start = Date.now();
    await sleep(50);
    expect(Date.now() - start).toBeGreaterThanOrEqual(40); // small tolerance
  });
});
