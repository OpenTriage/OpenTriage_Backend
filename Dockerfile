# ── Stage 1: Dependencies ─────────────────────────────────────────────────────
FROM node:20-alpine AS deps

RUN apk add --no-cache libc6-compat
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --frozen-lockfile

# ── Stage 2: Build ────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN npm run build

# Prune dev deps after build
RUN npm prune --omit=dev

# ── Stage 3: Production Runner ────────────────────────────────────────────────
FROM node:20-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
ENV HOSTNAME=0.0.0.0

# Non-root user for security
RUN addgroup --system --gid 1001 nodejs \
 && adduser  --system --uid 1001 expressjs

COPY --from=builder --chown=expressjs:nodejs /app/dist        ./dist
COPY --from=builder --chown=expressjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=expressjs:nodejs /app/package.json ./package.json

# Create writable directory for the local SQLite replica
RUN mkdir -p /app/data && chown expressjs:nodejs /app/data
ENV REPLICA_DB_PATH=/app/data/replica.db

USER expressjs

EXPOSE 3001

# Graceful shutdown handled inside server.ts (SIGTERM listener)
CMD ["node", "dist/server.js"]
