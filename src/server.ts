/**
 * Server Entry Point
 *
 * Creates the HTTP server, attaches Socket.io, and starts listening.
 * Imports the app factory so Socket.io shares the same HTTP server.
 *
 * Socket.io rooms:
 *   rag:<sessionId>   — RAG streaming events
 *   agent:<sessionId> — Agent thought streaming + HITL replies
 */

import http from "http";
import { Server as SocketIO } from "socket.io";
import { createApp } from "./app";
import { env } from "./config/env";
import { ALLOWED_ORIGINS, isAllowedOrigin } from "./config/cors";

const app = createApp();
const httpServer = http.createServer(app);

// ── Socket.io ────────────────────────────────────────────────────────────────
const io = new SocketIO(httpServer, {
  path: "/socket.io",
  cors: {
    origin: (origin, callback) => {
      if (!origin || isAllowedOrigin(origin)) callback(null, true);
      else callback(new Error(`Socket.io CORS: "${origin}" not allowed`));
    },
    methods: ["GET", "POST"],
    credentials: true,
  },
  transports: ["websocket", "polling"],
});

// Store globally so controllers can emit events
(globalThis as any).__socketIO = io;

io.on("connection", (socket) => {
  console.log(`[Socket.io] Connected: ${socket.id}`);

  socket.on("join_rag_session", (sessionId: string) => {
    socket.join(`rag:${sessionId}`);
    console.log(`[Socket.io] ${socket.id} → rag:${sessionId}`);
  });

  socket.on("leave_rag_session", (sessionId: string) => {
    socket.leave(`rag:${sessionId}`);
  });

  socket.on("join_agent_session", (sessionId: string) => {
    socket.join(`rag:${sessionId}`); // same room scheme
    console.log(`[Socket.io] ${socket.id} → agent:${sessionId}`);
  });

  socket.on("leave_agent_session", (sessionId: string) => {
    socket.leave(`rag:${sessionId}`);
  });

  // HITL — human reply to an agent guidance request
  socket.on("human_reply", ({ sessionId, reply }: { sessionId: string; reply: string }) => {
    console.log(`[Socket.io] human_reply for ${sessionId}: ${(reply ?? "").slice(0, 80)}`);

    const pendingMap = (globalThis as any).__pendingGuidance as Map<
      string,
      { resolve: Function; request?: any }
    >;

    const pending = pendingMap?.get(sessionId);
    if (pending?.resolve) {
      pending.resolve({
        sessionId,
        thoughtId: pending.request?.thoughtId ?? 0,
        reply: reply ?? "No reply provided.",
        timestamp: new Date().toISOString(),
      });
      pendingMap.delete(sessionId);
    } else {
      console.warn(`[Socket.io] No pending guidance for session ${sessionId}`);
    }
  });

  socket.on("disconnect", (reason) => {
    console.log(`[Socket.io] Disconnected: ${socket.id} (${reason})`);
  });
});

// ── Start ─────────────────────────────────────────────────────────────────────
httpServer.listen(env.PORT, env.HOSTNAME, () => {
  console.log(`\n🚀 OpenTriage API ready`);
  console.log(`   http://${env.HOSTNAME}:${env.PORT}`);
  console.log(`   Socket.io on same port\n`);
});

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("[Server] SIGTERM received — shutting down gracefully");
  httpServer.close(() => {
    console.log("[Server] HTTP server closed");
    process.exit(0);
  });
});
