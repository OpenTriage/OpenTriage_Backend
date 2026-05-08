import type { Request, Response } from "express";
import { db } from "../db/client";
import { chatSessions, chatMessages, globalChatMessages, chatSessionMentees } from "../db/schema";
import { eq, desc } from "drizzle-orm";
import { generateId, now } from "../lib/utils";
import { createError } from "../middleware/errorHandler";

export const ChatController = {
  /** GET /api/chat/sessions */
  async listSessions(req: Request, res: Response) {
    const sessions = await db
      .select()
      .from(chatSessions)
      .where(eq(chatSessions.mentorId, req.user!.id))
      .orderBy(desc(chatSessions.lastActivityAt))
      .limit(50);
    res.json({ sessions, total: sessions.length });
  },

  /**
   * POST /api/chat/sessions
   * Body: { sessionType?, issueId?, repoName?, topic? }
   */
  async createSession(req: Request, res: Response) {
    const { sessionType, issueId, repoName, topic } = req.body as Record<string, string | undefined>;
    const session = {
      id: generateId(),
      mentorId: req.user!.id,
      mentorUsername: req.user!.username,
      sessionType: sessionType ?? "one_on_one",
      issueId: issueId ?? null,
      repoName: repoName ?? null,
      topic: topic ?? null,
      status: "active",
      startedAt: now(),
      lastActivityAt: now(),
      messageCount: 0,
      durationMinutes: 0,
    };
    await db.insert(chatSessions).values(session);
    res.status(201).json({ session });
  },

  /** GET /api/chat/sessions/:id/messages */
  async getMessages(req: Request, res: Response) {
    const msgs = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.sessionId, req.params.id as string))
      .orderBy(chatMessages.timestamp)
      .limit(200);
    res.json({ messages: msgs, total: msgs.length });
  },

  /**
   * POST /api/chat/sessions/:id/messages
   * Body: { content, messageType?, language? }
   */
  async sendMessage(req: Request, res: Response) {
    const [session] = await db.select().from(chatSessions).where(eq(chatSessions.id, req.params.id as string)).limit(1);
    if (!session) throw createError(404, "Session not found");

    const { content, messageType, language } = req.body as Record<string, string | undefined>;
    if (!content) throw createError(400, "content is required");

    const msg = {
      id: generateId(),
      sessionId: req.params.id as string,
      senderId: req.user!.id,
      senderUsername: req.user!.username,
      isMentor: session.mentorId === req.user!.id,
      content,
      messageType: messageType ?? "text",
      language: language ?? null,
      isAiGenerated: false,
      containsResource: false,
      timestamp: now(),
    };

    await db.insert(chatMessages).values(msg);
    await db.update(chatSessions)
      .set({ lastActivityAt: now(), messageCount: (session.messageCount ?? 0) + 1 })
      .where(eq(chatSessions.id, req.params.id as string));

    res.status(201).json({ message: msg });
  },

  /** PUT /api/chat/sessions/:id/end */
  async endSession(req: Request, res: Response) {
    const [session] = await db.select().from(chatSessions).where(eq(chatSessions.id, req.params.id as string)).limit(1);
    if (!session) throw createError(404, "Session not found");
    if (session.mentorId !== req.user!.id) throw createError(403, "Not your session");

    await db.update(chatSessions)
      .set({ status: "completed", endedAt: now() })
      .where(eq(chatSessions.id, req.params.id as string));

    res.json({ message: "Session ended" });
  },

  /** GET /api/chat/global */
  async getGlobal(_req: Request, res: Response) {
    const msgs = await db
      .select()
      .from(globalChatMessages)
      .orderBy(desc(globalChatMessages.timestamp))
      .limit(100);
    res.json({ messages: msgs.reverse(), total: msgs.length });
  },

  /**
   * POST /api/chat/global
   * Body: { content }
   */
  async sendGlobal(req: Request, res: Response) {
    const { content } = req.body as { content?: string };
    if (!content) throw createError(400, "content is required");

    const msg = {
      id: generateId(),
      senderId: req.user!.id,
      senderUsername: req.user!.username,
      senderAvatarUrl: req.user!.avatarUrl,
      content,
      timestamp: now(),
    };

    await db.insert(globalChatMessages).values(msg);

    // Broadcast via Socket.io if available
    const io = (globalThis as any).__socketIO;
    if (io) io.emit("global_message", msg);

    res.status(201).json({ message: msg });
  },
};
