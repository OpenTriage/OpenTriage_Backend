/**
 * Turso Embedded Replica + Drizzle Database Client
 *
 * Architecture:
 *  - Local reads  → replica.db (instant, zero-latency SQLite)
 *  - Remote writes → Turso cloud database
 *  - Auto-sync     → configurable interval (default: 60 s)
 *
 * The client is lazily initialised so import doesn't crash during
 * Jest runs where TURSO_* vars are intentionally absent.
 */

import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";
import path from "path";
import { env } from "../config/env";

let _client: Client | null = null;
let _db: LibSQLDatabase<typeof schema> | null = null;

function buildClient(): Client {
  const replicaPath =
    env.REPLICA_DB_PATH ?? path.join(process.cwd(), "replica.db");

  if (!env.TURSO_DATABASE_URL) {
    console.warn("[DB] TURSO_DATABASE_URL not set — running in file-only mode.");
  }

  console.log("[DB] Initialising Turso embedded replica:");
  console.log(`  • Replica : ${replicaPath}`);
  console.log(`  • Remote  : ${env.TURSO_DATABASE_URL?.slice(0, 40) ?? "none"}…`);
  console.log(`  • Sync    : every ${env.SYNC_INTERVAL}s`);

  const client = createClient({
    url: `file:${replicaPath}`,
    syncUrl: env.TURSO_DATABASE_URL,
    authToken: env.TURSO_AUTH_TOKEN,
    syncInterval: env.SYNC_INTERVAL,
    encryptionKey: env.REPLICA_ENCRYPTION_KEY,
  });

  console.log("[DB] ✅ Client ready");
  return client;
}

function getClient(): Client {
  if (!_client) _client = buildClient();
  return _client;
}

/** Manually trigger a sync between local replica and remote Turso. */
export async function syncReplica(): Promise<void> {
  const client = getClient();
  if ("sync" in client && typeof (client as any).sync === "function") {
    console.log("[DB] Syncing replica…");
    await (client as any).sync();
    console.log("[DB] ✅ Replica synced");
  }
}

/** Returns replica health info — used by /api/health. */
export async function getReplicaStatus() {
  const replicaPath =
    env.REPLICA_DB_PATH ?? path.join(process.cwd(), "replica.db");
  const fs = await import("fs/promises");

  let initialised = false;
  try {
    const stats = await fs.stat(replicaPath);
    initialised = stats.size > 0;
  } catch {
    // File not yet created
  }

  return {
    replicaPath,
    syncUrl: env.TURSO_DATABASE_URL?.slice(0, 50) ?? "not configured",
    syncIntervalSeconds: env.SYNC_INTERVAL,
    initialised,
  };
}

/**
 * Drizzle DB instance — lazily created via Proxy.
 * Import this wherever you need to query the database.
 *
 * @example
 * import { db } from "@/db/client";
 * const users = await db.select().from(usersTable).all();
 */
export const db = new Proxy({} as LibSQLDatabase<typeof schema>, {
  get(_target, prop, receiver) {
    if (!_db) {
      _db = drizzle(getClient(), { schema });
      console.log("[DB] ✅ Drizzle instance ready");
    }
    return Reflect.get(_db, prop, receiver);
  },
});

/** Only used in tests — lets each suite inject an isolated in-memory DB. */
export function __setDb(instance: LibSQLDatabase<typeof schema>): void {
  _db = instance;
}
export function __resetDb(): void {
  _db = null;
  _client = null;
}
