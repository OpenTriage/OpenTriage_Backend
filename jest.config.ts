import type { Config } from "jest";

const config: Config = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/tests"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  // 1. Tell ts-jest to transform both .ts and .js files
  transform: {
    "^.+\\.(ts|js)$": "ts-jest",
  },
  // 2. Allow Jest to transpile ESM-only packages inside node_modules
  transformIgnorePatterns: [
    "node_modules/(?!(uuid|@octokit|universal-user-agent|before-after-hook)/)",
  ],
  testMatch: ["**/*.test.ts"],
  collectCoverageFrom: [
    "src/**/*.ts",
    "!src/server.ts",  // Exclude entry-point (not unit-testable)
    "!src/db/migrate.ts",
  ],
  coverageDirectory: "coverage",
  coverageReporters: ["text", "lcov", "html"],
  coverageThreshold: {
    global: {
      branches: 60,
      functions: 70,
      lines: 70,
      statements: 70,
    },
  },
  clearMocks: true,
  restoreMocks: true,
};

export default config;