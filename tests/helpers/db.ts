/**
 * In-Memory SQLite Test Database Helper
 *
 * Creates an isolated libsql in-memory database with the full schema applied.
 * Use `setupTestDb()` in beforeEach and `teardownTestDb()` in afterEach.
 *
 * Usage:
 *   import { setupTestDb, teardownTestDb, testDb } from "../helpers/db";
 *   beforeEach(async () => { await setupTestDb(); });
 *   afterEach(async () => { await teardownTestDb(); });
 */

import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "../../src/db/schema";
import { __setDb, __resetDb } from "../../src/db/client";

// Kept in module scope — re-created for each test suite
let _testDb: ReturnType<typeof drizzle<typeof schema>> | null = null;

export async function setupTestDb() {
  const client = createClient({ url: ":memory:" });

  // Create all tables from the schema
  await client.executeMultiple(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      github_id INTEGER UNIQUE NOT NULL,
      username TEXT NOT NULL,
      avatar_url TEXT NOT NULL,
      role TEXT,
      github_access_token TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS repositories (
      id TEXT PRIMARY KEY,
      github_repo_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      owner TEXT NOT NULL,
      user_id TEXT NOT NULL,
      added_by_user INTEGER DEFAULT 0,
      etag TEXT,
      last_synced_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS issues (
      id TEXT PRIMARY KEY,
      github_issue_id INTEGER NOT NULL,
      number INTEGER NOT NULL,
      title TEXT NOT NULL,
      body TEXT,
      body_summary TEXT,
      author_name TEXT NOT NULL,
      repo_id TEXT NOT NULL,
      repo_name TEXT NOT NULL,
      owner TEXT,
      repo TEXT,
      html_url TEXT,
      state TEXT NOT NULL DEFAULT 'open',
      is_pr INTEGER NOT NULL DEFAULT 0,
      author_association TEXT,
      head_sha TEXT,
      updated_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (repo_id) REFERENCES repositories(id)
    );

    CREATE TABLE IF NOT EXISTS triage_data (
      id TEXT PRIMARY KEY,
      issue_id TEXT NOT NULL,
      classification TEXT NOT NULL,
      summary TEXT NOT NULL,
      suggested_label TEXT NOT NULL,
      sentiment TEXT NOT NULL,
      bug_risk_score INTEGER,
      toxicity_flag INTEGER DEFAULT 0,
      analyzed_at TEXT NOT NULL,
      FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS profiles (
      user_id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      avatar_url TEXT,
      bio TEXT,
      location TEXT,
      website TEXT,
      twitter TEXT,
      available_for_mentoring INTEGER DEFAULT 0,
      profile_visibility TEXT DEFAULT 'public',
      show_email INTEGER DEFAULT 0,
      github_stats TEXT,
      stats_updated_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      sender_id TEXT NOT NULL,
      receiver_id TEXT NOT NULL,
      content TEXT NOT NULL,
      read INTEGER DEFAULT 0,
      timestamp TEXT NOT NULL,
      edited_at TEXT,
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS trophies (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      username TEXT NOT NULL,
      trophy_type TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      rarity TEXT NOT NULL,
      svg_data TEXT,
      is_public INTEGER DEFAULT 1,
      share_url TEXT,
      earned_for TEXT,
      milestone_value INTEGER,
      awarded_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS global_chat_messages (
      id TEXT PRIMARY KEY,
      sender_id TEXT NOT NULL,
      sender_username TEXT NOT NULL,
      sender_avatar_url TEXT,
      content TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  _testDb = drizzle(client, { schema });

  // Inject into the db module so controllers use the in-memory DB
  __setDb(_testDb as any);

  return _testDb;
}

export async function teardownTestDb() {
  _testDb = null;
  __resetDb();
}

/** Direct access to the test DB instance for seeding in tests. */
export function testDb() {
  if (!_testDb) throw new Error("Call setupTestDb() first");
  return _testDb;
}
