/**
 * Environment Variable Configuration
 *
 * Uses Zod to validate all environment variables at startup.
 * The server will refuse to start if required vars are missing or malformed.
 */

import { z } from "zod";
import * as dotenv from "dotenv";

dotenv.config();

const envSchema = z.object({
  // Server
  PORT: z.coerce.number().int().positive().default(3001),
  HOSTNAME: z.string().default("0.0.0.0"),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

  // JWT
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),

  // Database
  TURSO_DATABASE_URL: z.string().optional(),
  TURSO_AUTH_TOKEN: z.string().optional(),
  REPLICA_DB_PATH: z.string().optional(),
  SYNC_INTERVAL: z.coerce.number().int().positive().default(60),
  REPLICA_ENCRYPTION_KEY: z.string().optional(),

  // GitHub OAuth
  GITHUB_CLIENT_ID: z.string().min(1, "GITHUB_CLIENT_ID is required"),
  GITHUB_CLIENT_SECRET: z.string().min(1, "GITHUB_CLIENT_SECRET is required"),
  GITHUB_CALLBACK_URL: z
    .string()
    .url()
    .default("http://localhost:3001/api/auth/github/callback"),

  // AI / OpenRouter
  OPENROUTER_API_KEY: z.string().optional(),

  // External AI Engine
  AI_ENGINE_URL: z.string().url().default("http://localhost:7860"),
  AI_ENGINE_API_KEY: z.string().optional(),

  // Ably
  ABLY_API_KEY: z.string().optional(),

  // App URLs
  NEXTAUTH_URL: z.string().url().default("http://localhost:3001"),
  FRONTEND_URL: z.string().url().default("http://localhost:5173"),
});

export type Env = z.infer<typeof envSchema>;

function parseEnv(): Env {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  • ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    console.error(`\n[Config] ❌ Invalid environment variables:\n${formatted}\n`);
    process.exit(1);
  }

  return result.data;
}

/**
 * Validated environment — imported throughout the app.
 * In tests, individual vars can be overridden via process.env before importing.
 */
export const env = parseEnv();
