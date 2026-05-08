import type { Request, Response } from "express";
import { db } from "../db/client";
import { messages } from "../db/schema";
import { eq, or, and, desc } from "drizzle-orm";
import { generateId, now } from "../lib/utils";
import { createError } from "../middleware/errorHandler";

export const MessagesController = {
  /**
   * GET /api/messages
   * Returns all direct messages for the current user (sent + received).
   */
  async list(req: Request, res: Response) {
    const userId = req.user!.id;
    const msgs = await db
      .select()
      .from(messages)
      .where(or(eq(messages.senderId, userId), eq(messages.receiverId, userId)))
      .orderBy(desc(messages.timestamp))
      .limit(100);

    res.json({ messages: msgs, total: msgs.length });
  },

  /**
   * POST /api/messages
   * Body: { receiverId, content }
   */
  async send(req: Request, res: Response) {
    const { receiverId, content } = req.body as { receiverId?: string; content?: string };
    if (!receiverId || !content) throw createError(400, "receiverId and content are required");

    const msg = {
      id: generateId(),
      senderId: req.user!.id,
      receiverId,
      content,
      read: false,
      timestamp: now(),
    };

    await db.insert(messages).values(msg);
    res.status(201).json({ message: msg });
  },

  /**
   * PUT /api/messages/:id/read
   * Mark a message as read.
   */
  async markRead(req: Request, res: Response) {
    const [msg] = await db.select().from(messages).where(eq(messages.id, req.params.id as string)).limit(1);
    if (!msg) throw createError(404, "Message not found");
    if (msg.receiverId !== req.user!.id) throw createError(403, "Not your message");

    await db.update(messages).set({ read: true }).where(eq(messages.id, req.params.id as string));
    res.json({ message: "Marked as read" });
  },

  /**
   * PUT /api/messages/:id
   * Body: { content }
   * Edit own message.
   */
  async edit(req: Request, res: Response) {
    const { content } = req.body as { content?: string };
    if (!content) throw createError(400, "content is required");

    const [msg] = await db.select().from(messages).where(eq(messages.id, req.params.id as string)).limit(1);
    if (!msg) throw createError(404, "Message not found");
    if (msg.senderId !== req.user!.id) throw createError(403, "Not your message");

    await db.update(messages).set({ content, editedAt: now() }).where(eq(messages.id, req.params.id as string));
    res.json({ message: "Message updated" });
  },

  /**
   * DELETE /api/messages/:id
   */
  async remove(req: Request, res: Response) {
    const [msg] = await db.select().from(messages).where(eq(messages.id, req.params.id as string)).limit(1);
    if (!msg) throw createError(404, "Message not found");
    if (msg.senderId !== req.user!.id) throw createError(403, "Not your message");

    await db.delete(messages).where(eq(messages.id, req.params.id as string));
    res.json({ message: "Message deleted" });
  },
};
