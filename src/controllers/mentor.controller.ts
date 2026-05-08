import type { Request, Response } from "express";
import { db } from "../db/client";
import {
  mentors, mentorMatches, mentorshipRequests, mentorRatings,
  mentorTechStack, mentorLanguages, mentorFrameworks, mentorPreferredTopics,
} from "../db/schema";
import { eq, desc, and } from "drizzle-orm";
import { generateId, now } from "../lib/utils";
import { createError } from "../middleware/errorHandler";
import { aiClient } from "../lib/ai-client";

export const MentorController = {
  /**
   * GET /api/mentor
   * List active mentors (paginated).
   */
  async list(_req: Request, res: Response) {
    const mentorList = await db
      .select()
      .from(mentors)
      .where(eq(mentors.isActive, true))
      .orderBy(desc(mentors.avgRating))
      .limit(50);

    res.json({ mentors: mentorList, total: mentorList.length });
  },

  /**
   * GET /api/mentor/matches
   * Returns AI-suggested mentor matches for the current user.
   */
  async getMatches(req: Request, res: Response) {
    const result = await aiClient.findMentorMatches(req.user!.id, req.user!.username, 5);

    if (!result.success) {
      // Fallback to top-rated mentors if AI engine unavailable
      const fallback = await db
        .select()
        .from(mentors)
        .where(eq(mentors.isActive, true))
        .orderBy(desc(mentors.avgRating))
        .limit(5);
      return res.json({ matches: fallback, source: "fallback" });
    }

    res.json({ matches: result.data, source: "ai" });
  },

  /**
   * POST /api/mentor/register
   * Register the current user as a mentor.
   */
  async register(req: Request, res: Response) {
    const existing = await db.select().from(mentors).where(eq(mentors.userId, req.user!.id)).limit(1);
    if (existing.length > 0) {
      return res.json({ message: "Already registered as mentor", mentor: existing[0] });
    }

    const {
      expertiseLevel, availabilityHoursPerWeek, timezone, bio,
      techStack, languages, frameworks, preferredTopics,
    } = req.body as Record<string, any>;

    const mentorId = generateId();
    const mentor = {
      id: mentorId,
      userId: req.user!.id,
      username: req.user!.username,
      avatarUrl: req.user!.avatarUrl,
      expertiseLevel: expertiseLevel ?? "intermediate",
      availabilityHoursPerWeek: availabilityHoursPerWeek ?? 5,
      timezone: timezone ?? null,
      bio: bio ?? null,
      isActive: true,
      menteeCount: 0,
      sessionsCompleted: 0,
      avgRating: 0,
      totalRatings: 0,
      maxMentees: 3,
      createdAt: now(),
      updatedAt: now(),
    };

    await db.insert(mentors).values(mentor);

    // Insert junction rows
    if (Array.isArray(techStack) && techStack.length > 0) {
      await db.insert(mentorTechStack).values(techStack.map((t: string) => ({ mentorId, tech: t })));
    }
    if (Array.isArray(languages) && languages.length > 0) {
      await db.insert(mentorLanguages).values(languages.map((l: string) => ({ mentorId, language: l })));
    }
    if (Array.isArray(frameworks) && frameworks.length > 0) {
      await db.insert(mentorFrameworks).values(frameworks.map((f: string) => ({ mentorId, framework: f })));
    }
    if (Array.isArray(preferredTopics) && preferredTopics.length > 0) {
      await db.insert(mentorPreferredTopics).values(preferredTopics.map((t: string) => ({ mentorId, topic: t })));
    }

    res.status(201).json({ message: "Registered as mentor", mentor });
  },

  /**
   * PUT /api/mentor/:id
   * Update mentor profile fields.
   */
  async update(req: Request, res: Response) {
    const [mentor] = await db.select().from(mentors).where(eq(mentors.id, req.params.id as string)).limit(1);
    if (!mentor) throw createError(404, "Mentor not found");
    if (mentor.userId !== req.user!.id) throw createError(403, "Not your mentor profile");

    const { expertiseLevel, availabilityHoursPerWeek, timezone, bio, isActive } = req.body as Record<string, any>;
    await db.update(mentors)
      .set({ expertiseLevel, availabilityHoursPerWeek, timezone, bio, isActive, updatedAt: now() })
      .where(eq(mentors.id, req.params.id as string));

    res.json({ message: "Mentor profile updated" });
  },

  /**
   * POST /api/mentor/request
   * Body: { mentorId, issueId?, message? }
   * Send a mentorship request.
   */
  async requestMentorship(req: Request, res: Response) {
    const { mentorId, issueId, message } = req.body as Record<string, string | undefined>;
    if (!mentorId) throw createError(400, "mentorId is required");

    const [mentor] = await db.select().from(mentors).where(eq(mentors.id, mentorId)).limit(1);
    if (!mentor) throw createError(404, "Mentor not found");

    const request = {
      id: generateId(),
      menteeId: req.user!.id,
      menteeUsername: req.user!.username,
      mentorId,
      mentorUsername: mentor.username,
      issueId: issueId ?? null,
      message: message ?? null,
      status: "pending",
      createdAt: now(),
    };

    await db.insert(mentorshipRequests).values(request);
    res.status(201).json({ message: "Mentorship request sent", request });
  },

  /**
   * PUT /api/mentor/request/:id
   * Body: { status: "accepted" | "declined" }
   * Accept or decline a request (mentor only).
   */
  async respondToRequest(req: Request, res: Response) {
    const { status } = req.body as { status?: string };
    if (!status || !["accepted", "declined"].includes(status)) {
      throw createError(400, 'status must be "accepted" or "declined"');
    }

    const [mentorRecord] = await db.select().from(mentors).where(eq(mentors.userId, req.user!.id)).limit(1);
    if (!mentorRecord) throw createError(403, "You are not a mentor");

    const [request] = await db.select().from(mentorshipRequests).where(eq(mentorshipRequests.id, req.params.id as string)).limit(1);
    if (!request) throw createError(404, "Request not found");
    if (request.mentorId !== mentorRecord.id) throw createError(403, "Not your request");

    await db.update(mentorshipRequests).set({ status }).where(eq(mentorshipRequests.id, req.params.id as string));
    res.json({ message: `Request ${status}` });
  },

  /**
   * POST /api/mentor/rate
   * Body: { mentorId, rating (1-5), feedback? }
   */
  async rate(req: Request, res: Response) {
    const { mentorId, rating, feedback } = req.body as Record<string, any>;
    if (!mentorId || !rating) throw createError(400, "mentorId and rating are required");
    if (rating < 1 || rating > 5) throw createError(400, "rating must be 1–5");

    const [mentor] = await db.select().from(mentors).where(eq(mentors.id, mentorId)).limit(1);
    if (!mentor) throw createError(404, "Mentor not found");

    await db.insert(mentorRatings).values({
      id: generateId(),
      mentorId,
      menteeId: req.user!.id,
      rating,
      feedback: feedback ?? null,
      createdAt: now(),
    });

    // Update rolling average
    const newTotal = (mentor.totalRatings ?? 0) + 1;
    const newAvg = ((mentor.avgRating ?? 0) * (mentor.totalRatings ?? 0) + rating) / newTotal;
    await db.update(mentors).set({ avgRating: newAvg, totalRatings: newTotal, updatedAt: now() }).where(eq(mentors.id, mentorId));

    res.status(201).json({ message: "Rating submitted" });
  },
};
