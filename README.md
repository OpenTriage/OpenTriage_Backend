# OpenTriage Backend API

A production-ready **Express.js + TypeScript** REST API powering [OpenTriage](https://open-triage.vercel.app) — an AI-assisted GitHub issue triage and mentorship platform.

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Tech Stack](#tech-stack)
4. [Project Structure](#project-structure)
5. [Getting Started](#getting-started)
6. [Environment Variables](#environment-variables)
7. [API Reference](#api-reference)
8. [Authentication](#authentication)
9. [Database](#database)
10. [Testing](#testing)
11. [Docker](#docker)
12. [Contributing](#contributing)

---

## Overview

OpenTriage Backend provides the following capabilities:

| Feature | Description |
|---|---|
| 🔐 **GitHub OAuth** | Sign-in with GitHub, JWT issuance |
| 🤖 **AI Triage** | Classify issues/PRs using OpenRouter LLMs + RAG context |
| 🗂️ **Repository Management** | Track and sync GitHub repositories |
| 👥 **Mentorship** | Mentor registration, AI-powered matching, session management |
| 💬 **Messaging** | Direct messages + mentor chat sessions + global chat |
| 🏆 **Gamification** | Trophy/badge system, contributor leaderboard |
| 🔍 **RAG** | Index repositories and run semantic Q&A over project history |
| 🤖 **Agent** | HITL (Human-in-the-Loop) AI agent for deep issue analysis |
| ⚡ **Real-time** | Socket.io for streaming agent thoughts and global chat |

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                     Clients                          │
│          (React Frontend / Vite / Postman)           │
└──────────────────────┬──────────────────────────────┘
                       │  HTTP + WebSocket
┌──────────────────────▼──────────────────────────────┐
│             Express.js Backend (this repo)           │
│                                                       │
│  src/middleware/                                      │
│    ├── cors.ts          CORS validation               │
│    ├── authenticate.ts  JWT → req.user                │
│    ├── requireRole.ts   RBAC guard                    │
│    └── errorHandler.ts  Central error handling        │
│                                                       │
│  src/routes/            Thin HTTP verb wiring         │
│  src/controllers/       Business logic per domain     │
│  src/lib/               Reusable utilities            │
│  src/db/                Drizzle ORM + schema          │
│                                                       │
│  Socket.io (same HTTP port, /socket.io path)          │
└──────────┬──────────────────────┬───────────────────┘
           │                      │
┌──────────▼──────┐    ┌──────────▼──────────────────┐
│  Turso / SQLite │    │   External AI Engine         │
│  (libsql)       │    │   (Python microservice)      │
│  Embedded       │    │   /triage /rag /agent        │
│  Replica        │    └─────────────────────────────┘
└─────────────────┘
```

### Layer Responsibilities

| Layer | Folder | Responsibility |
|---|---|---|
| Routes | `src/routes/` | HTTP verbs → controller method, apply middleware |
| Controllers | `src/controllers/` | Parse request, call DB/services, build response |
| Lib | `src/lib/` | Pure utilities: JWT, GitHub API, AI client |
| Middleware | `src/middleware/` | Cross-cutting: auth, CORS, error handling |
| DB | `src/db/` | Drizzle schema + libsql client |
| Config | `src/config/` | Zod-validated env, CORS origins |

---

## Tech Stack

| Concern | Technology |
|---|---|
| Runtime | Node.js 20 |
| Framework | Express.js 4 |
| Language | TypeScript 5 (strict mode) |
| Database | SQLite via [Turso](https://turso.tech) (embedded replica) |
| ORM | [Drizzle ORM](https://orm.drizzle.team) |
| Auth | JWT (jsonwebtoken) + GitHub OAuth |
| Real-time | Socket.io 4 |
| AI | OpenRouter API (LLM) + external Python AI Engine (RAG/Agent) |
| Testing | Jest + ts-jest + supertest |
| Env validation | Zod |
| Containerisation | Docker (multi-stage) + Docker Compose |

---

## Project Structure

```
backend/
├── src/
│   ├── app.ts                  # Express app factory (no listen — testable)
│   ├── server.ts               # Entry point: HTTP + Socket.io + listen
│   │
│   ├── config/
│   │   ├── env.ts              # Zod-validated environment variables
│   │   └── cors.ts             # Allowed origins list + helper
│   │
│   ├── db/
│   │   ├── client.ts           # Turso client, Drizzle instance, sync helpers
│   │   └── schema.ts           # All table definitions + relations
│   │
│   ├── lib/
│   │   ├── auth.ts             # JWT create / verify / extract
│   │   ├── ai-client.ts        # OpenRouter + AI Engine proxy helpers
│   │   ├── github-client.ts    # Octokit wrappers
│   │   └── utils.ts            # generateId, now, truncate, …
│   │
│   ├── middleware/
│   │   ├── authenticate.ts     # JWT → req.user
│   │   ├── requireRole.ts      # RBAC: MAINTAINER | CONTRIBUTOR
│   │   ├── cors.ts             # Express cors() configuration
│   │   └── errorHandler.ts     # Global error handler + createError()
│   │
│   ├── routes/                 # One file per domain
│   │   ├── index.ts            # Master router
│   │   ├── health.routes.ts
│   │   ├── auth.routes.ts
│   │   ├── triage.routes.ts
│   │   ├── issues.routes.ts
│   │   ├── repositories.routes.ts
│   │   ├── profile.routes.ts
│   │   ├── mentor.routes.ts
│   │   ├── messages.routes.ts
│   │   ├── chat.routes.ts
│   │   ├── badges.routes.ts
│   │   ├── leaderboard.routes.ts
│   │   ├── rag.routes.ts
│   │   ├── agent.routes.ts
│   │   ├── sync.routes.ts
│   │   └── user.routes.ts
│   │
│   ├── controllers/            # Business logic — one file per domain
│   │   ├── health.controller.ts
│   │   ├── auth.controller.ts
│   │   ├── triage.controller.ts
│   │   ├── issues.controller.ts
│   │   ├── repositories.controller.ts
│   │   ├── profile.controller.ts
│   │   ├── mentor.controller.ts
│   │   ├── messages.controller.ts
│   │   ├── chat.controller.ts
│   │   ├── badges.controller.ts
│   │   ├── leaderboard.controller.ts
│   │   ├── rag.controller.ts
│   │   ├── agent.controller.ts
│   │   ├── sync.controller.ts
│   │   └── user.controller.ts
│   │
│   └── types/
│       └── express.d.ts        # req.user type augmentation
│
├── tests/
│   ├── helpers/
│   │   ├── db.ts               # In-memory SQLite DB for tests
│   │   └── request.ts          # Supertest helpers
│   ├── unit/
│   │   ├── lib/
│   │   │   ├── utils.test.ts
│   │   │   └── auth.test.ts
│   │   └── middleware/
│   │       ├── authenticate.test.ts
│   │       └── requireRole.test.ts
│   └── integration/
│       ├── health.test.ts
│       ├── auth.test.ts
│       ├── triage.test.ts
│       ├── issues.test.ts
│       └── repositories.test.ts
│
├── drizzle/                    # SQL migration files
├── .env.example
├── .gitignore
├── docker-compose.yml
├── Dockerfile
├── drizzle.config.ts
├── jest.config.ts
├── package.json
├── tsconfig.json
└── README.md
```

---

## Getting Started

### Prerequisites

- **Node.js** 20+
- **npm** 9+
- A [Turso](https://turso.tech) database (or use file-only mode for local dev)
- A GitHub OAuth App ([create one here](https://github.com/settings/developers))

### 1. Clone and install

```bash
cd backend
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env with your values (see Environment Variables below)
```

### 3. Run database migrations

```bash
npm run db:push          # Push schema to Turso
# or
npm run db:generate      # Generate migration SQL files
```

### 4. Start the development server

```bash
npm run dev              # tsx watch — hot-reloads on file changes
```

The server will start at `http://localhost:3001` with Socket.io on the same port.

---

## Environment Variables

All variables are validated at startup using **Zod**. The server **will not start** if required variables are missing.

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORT` | No | `3001` | HTTP port |
| `HOSTNAME` | No | `0.0.0.0` | Bind address |
| `NODE_ENV` | No | `development` | `development` \| `production` \| `test` |
| `JWT_SECRET` | **Yes** | — | Secret for signing JWTs (min 16 chars) |
| `TURSO_DATABASE_URL` | No | — | Remote Turso DB URL (omit for file-only) |
| `TURSO_AUTH_TOKEN` | No | — | Turso auth token |
| `REPLICA_DB_PATH` | No | `./replica.db` | Path for the local SQLite replica |
| `SYNC_INTERVAL` | No | `60` | Seconds between auto-syncs |
| `GITHUB_CLIENT_ID` | **Yes** | — | GitHub OAuth app client ID |
| `GITHUB_CLIENT_SECRET` | **Yes** | — | GitHub OAuth app client secret |
| `GITHUB_CALLBACK_URL` | No | `http://localhost:3001/api/auth/github/callback` | OAuth redirect URI |
| `OPENROUTER_API_KEY` | No | — | Key for OpenRouter AI completions |
| `AI_ENGINE_URL` | No | `http://localhost:7860` | External Python AI Engine URL |
| `AI_ENGINE_API_KEY` | No | — | Auth key for AI Engine |
| `ABLY_API_KEY` | No | — | Ably realtime key |
| `FRONTEND_URL` | No | `http://localhost:5173` | Frontend URL for OAuth redirects |

---

## API Reference

All routes are prefixed with `/api`.

### Health

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | None | Liveness probe — uptime + DB status |

### Auth

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/auth/github` | None | Redirect to GitHub OAuth |
| `GET` | `/api/auth/github/callback` | None | OAuth callback — issues JWT |
| `GET` | `/api/auth/me` | JWT | Return current user |
| `POST` | `/api/auth/select-role` | JWT | Choose `MAINTAINER` or `CONTRIBUTOR` |

### Triage

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/triage` | JWT | Classify an issue with AI (`{ issueId }`) |
| `GET` | `/api/triage?issueId=<id>` | JWT | Fetch triage result for an issue |

### Issues

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/issues` | JWT | List issues (`?repoId`, `?state`, `?isPR`) |
| `GET` | `/api/issues/:id` | JWT | Get issue by ID |
| `GET` | `/api/issues/:id/details` | JWT | Get full body (fetches from GitHub if not cached) |
| `POST` | `/api/issues/reply` | JWT | Post a GitHub comment (`{ issueId, body }`) |
| `POST` | `/api/issues/save` | JWT | Save an issue (`{ issueId }`) |

### Repositories

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/repositories` | JWT | List tracked repositories |
| `POST` | `/api/repositories` | JWT + MAINTAINER | Add a repository (`{ owner, repo }`) |
| `DELETE` | `/api/repositories/:id` | JWT + MAINTAINER | Remove a repository |
| `GET` | `/api/repositories/contributor` | JWT | List maintainer-added repos |

### Profile

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/profile` | JWT | Get current user's profile |
| `PUT` | `/api/profile` | JWT | Update profile + skills/topics/repos |
| `GET` | `/api/profile/:username` | JWT | Get a public profile by username |

### Mentor

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/mentor` | JWT | List active mentors |
| `GET` | `/api/mentor/matches` | JWT | AI-suggested mentor matches |
| `POST` | `/api/mentor/register` | JWT | Register as a mentor |
| `PUT` | `/api/mentor/:id` | JWT | Update mentor profile |
| `POST` | `/api/mentor/request` | JWT | Send a mentorship request |
| `PUT` | `/api/mentor/request/:id` | JWT | Accept or decline a request |
| `POST` | `/api/mentor/rate` | JWT | Rate a mentor (1–5) |

### Messages (DMs)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/messages` | JWT | List direct messages |
| `POST` | `/api/messages` | JWT | Send a message (`{ receiverId, content }`) |
| `PUT` | `/api/messages/:id/read` | JWT | Mark message as read |
| `PUT` | `/api/messages/:id` | JWT | Edit a message |
| `DELETE` | `/api/messages/:id` | JWT | Delete a message |

### Chat

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/chat/sessions` | JWT | List chat sessions |
| `POST` | `/api/chat/sessions` | JWT | Create a session |
| `GET` | `/api/chat/sessions/:id/messages` | JWT | Get session messages |
| `POST` | `/api/chat/sessions/:id/messages` | JWT | Send a message in session |
| `PUT` | `/api/chat/sessions/:id/end` | JWT | End a session |
| `GET` | `/api/chat/global` | JWT | Get global chat messages |
| `POST` | `/api/chat/global` | JWT | Post a global message |

### Badges / Trophies

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/badges` | JWT | Get current user's trophies |
| `GET` | `/api/badges/:userId` | JWT | Get a user's public trophies |

### Leaderboard

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/leaderboard` | JWT | Top contributors ranked by trophy count |

### RAG

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/rag/index` | JWT | Index a repository (`{ repoName }`) |
| `POST` | `/api/rag/chat` | JWT | Ask a question (`{ question, repoName? }`) |
| `POST` | `/api/rag/search` | JWT | Semantic search (`{ query, repoName? }`) |

### Agent

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/agent/analyze` | JWT | Dispatch AI agent on an issue/PR |
| `GET` | `/api/agent/status/:sessionId` | JWT | Poll agent status |

### Sync

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/sync` | JWT | Trigger Turso replica sync |
| `GET` | `/api/sync/status` | JWT | Get replica sync status |

### User

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/user/:username` | JWT | Get public user info by GitHub username |

---

## Authentication

OpenTriage uses **GitHub OAuth 2.0** for authentication and **JWT** for session management.

### Flow

```
1. Frontend redirects user to:
   GET /api/auth/github

2. GitHub authenticates the user and redirects to:
   GET /api/auth/github/callback?code=<code>

3. Backend exchanges code for GitHub access token, upserts the user,
   and redirects to:
   <FRONTEND_URL>/auth/callback?token=<jwt>&needsRole=<bool>

4. Frontend stores the JWT and sends it with every request:
   Authorization: Bearer <jwt>
```

### JWT Payload

```json
{
  "user_id": "uuid",
  "role": "MAINTAINER | CONTRIBUTOR | null",
  "exp": 1234567890
}
```

Tokens expire after **30 days**. Refresh by calling `/api/auth/github` again.

### Role-Based Access Control

| Role | Access |
|---|---|
| No role (new user) | Must call `POST /api/auth/select-role` first |
| `CONTRIBUTOR` | Read repositories, issues, mentorship features, chat |
| `MAINTAINER` | All CONTRIBUTOR access + add/remove repositories |

---

## Database

### Technology

- **[Turso](https://turso.tech)** — SQLite-compatible distributed database
- **Embedded Replica** — a local `replica.db` file serves all reads instantly; writes sync to Turso cloud
- **[Drizzle ORM](https://orm.drizzle.team)** — type-safe query builder

### Schema Overview

```
users               Core user record (GitHub ID, role, access token)
repositories        Tracked GitHub repos
issues              GitHub issues + PRs (body fetched on-demand)
triage_data         AI classification results per issue
profiles            Extended user profile (bio, skills, visibility)
mentors             Mentor registrations
mentor_matches      AI-suggested mentor↔mentee pairs
mentorship_requests Mentee-initiated requests
mentor_ratings      Post-session ratings
chat_sessions       Mentor chat sessions
chat_messages       Messages within sessions
messages            Direct messages between users
global_chat_messages Global community chat
trophies            Gamification badges
resources           Shared learning resources
private_resources   Mentor-only resources visible to PR author
```

### Running Migrations

```bash
# Generate SQL migrations from schema changes
npm run db:generate

# Apply migrations to Turso
npm run db:push

# Open Drizzle Studio (visual DB browser)
npm run db:studio
```

---

## Testing

Tests are written with **Jest** + **ts-jest** + **supertest** and use an **in-memory SQLite** database — no Turso credentials needed.

### Run all tests

```bash
npm test
```

### Run with coverage report

```bash
npm run test:coverage
# Opens coverage/index.html for visual report
```

### Watch mode (TDD)

```bash
npm run test:watch
```

### Test Structure

```
tests/
├── helpers/
│   ├── db.ts          # In-memory DB: creates schema, seeds, tears down
│   └── request.ts     # Supertest helpers with/without auth header
├── unit/              # Pure function tests — no HTTP, no real DB
│   ├── lib/
│   │   ├── utils.test.ts      # generateId, now, truncate, …
│   │   └── auth.test.ts       # JWT create/verify/extract
│   └── middleware/
│       ├── authenticate.test.ts  # Auth guard paths
│       └── requireRole.test.ts   # RBAC guard paths
└── integration/       # Full request→response cycle with in-memory DB
    ├── health.test.ts
    ├── auth.test.ts
    ├── triage.test.ts         # Mocks OpenRouter + AI Engine fetch calls
    ├── issues.test.ts
    └── repositories.test.ts
```

### Writing a New Test

```typescript
// tests/integration/my-feature.test.ts

process.env.JWT_SECRET = "test-secret-at-least-16-chars";
process.env.GITHUB_CLIENT_ID = "test-id";
process.env.GITHUB_CLIENT_SECRET = "test-secret";

import { setupTestDb, teardownTestDb, testDb } from "../helpers/db";
import { getAuthRequest } from "../helpers/request";
import { createJwtToken } from "../../src/lib/auth";
import { users } from "../../src/db/schema";
import { now } from "../../src/lib/utils";

const user = { id: "u1", githubId: 1, username: "u", avatarUrl: "", role: "MAINTAINER",
               githubAccessToken: null, createdAt: now(), updatedAt: now() };

describe("GET /api/my-feature", () => {
  beforeEach(async () => {
    await setupTestDb();
    await testDb().insert(users).values(user);
  });
  afterEach(teardownTestDb);

  it("returns 200", async () => {
    const token = createJwtToken(user.id, user.role);
    const res = await getAuthRequest(token).get("/api/my-feature");
    expect(res.status).toBe(200);
  });
});
```

---

## Docker

### Build and run with Docker Compose

```bash
# Copy and fill in your env vars
cp .env.example .env

# Build + start
docker compose up --build

# Run in background
docker compose up -d

# Stop
docker compose down
```

### Build image manually

```bash
docker build -t opentriage-backend .
docker run -p 3001:3001 --env-file .env opentriage-backend
```

The container:
- Runs as a **non-root user** (`expressjs`, uid 1001)
- Stores the SQLite replica at `/app/data/replica.db` (persistent volume)
- Responds to `SIGTERM` for graceful shutdown
- Exposes a health check on `GET /api/health`

---

## Contributing

1. **Fork** the repository
2. Create a feature branch: `git checkout -b feat/my-feature`
3. Make your changes following the existing patterns:
   - Add a route in `src/routes/`
   - Implement logic in `src/controllers/`
   - Write tests in `tests/integration/`
4. Run `npm test` — all tests must pass
5. Open a Pull Request

### Code Style Guidelines

- **No `any` in new code** — use proper types or Zod schemas
- **No raw `process.env` access** — always use `env` from `src/config/env.ts`
- **No try/catch in controllers** — use `createError()` and let the global error handler deal with it
- **One controller method per HTTP operation** — keep methods focused
- **All DB queries in controllers** — services are for external API calls only
