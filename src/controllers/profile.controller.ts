import type { Request, Response } from "express";
import { db } from "../db/client";
import { profiles, profileSkills, profileMentoringTopics, profileConnectedRepos, users } from "../db/schema";
import { eq } from "drizzle-orm";
import { generateId, now } from "../lib/utils";
import { createError } from "../middleware/errorHandler";

export const ProfileController = {
  /**
   * GET /api/profile
   * Returns the authenticated user's full profile (with skills, topics, repos).
   */
  async get(req: Request, res: Response) {
    const userId = req.user!.id;

    const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);

    if (!profile) {
      // Auto-create a stub profile on first access
      const stub = {
        userId,
        username: req.user!.username,
        avatarUrl: req.user!.avatarUrl,
        createdAt: now(),
        updatedAt: now(),
      };
      await db.insert(profiles).values(stub);
      return res.json({ profile: stub, skills: [], mentoringTopics: [], connectedRepos: [] });
    }

    const [skills, mentoringTopics, connectedRepos] = await Promise.all([
      db.select().from(profileSkills).where(eq(profileSkills.profileId, userId)),
      db.select().from(profileMentoringTopics).where(eq(profileMentoringTopics.profileId, userId)),
      db.select().from(profileConnectedRepos).where(eq(profileConnectedRepos.profileId, userId)),
    ]);

    res.json({
      profile,
      skills: skills.map((s) => s.skill),
      mentoringTopics: mentoringTopics.map((t) => t.topic),
      connectedRepos: connectedRepos.map((r) => r.repoName),
    });
  },

  /**
   * PUT /api/profile
   * Update profile fields + replace skills/topics/repos arrays.
   * Body: { bio?, location?, website?, twitter?, availableForMentoring?,
   *         profileVisibility?, skills?, mentoringTopics?, connectedRepos? }
   */
  async update(req: Request, res: Response) {
    const userId = req.user!.id;
    const {
      bio, location, website, twitter,
      availableForMentoring, profileVisibility,
      skills, mentoringTopics, connectedRepos,
    } = req.body as Record<string, any>;

    // Upsert the profile row
    const existing = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);

    if (existing.length === 0) {
      await db.insert(profiles).values({
        userId,
        username: req.user!.username,
        avatarUrl: req.user!.avatarUrl,
        bio, location, website, twitter,
        availableForMentoring, profileVisibility,
        createdAt: now(),
        updatedAt: now(),
      });
    } else {
      await db.update(profiles)
        .set({ bio, location, website, twitter, availableForMentoring, profileVisibility, updatedAt: now() })
        .where(eq(profiles.userId, userId));
    }

    // Replace junction rows atomically
    if (Array.isArray(skills)) {
      await db.delete(profileSkills).where(eq(profileSkills.profileId, userId));
      if (skills.length > 0) {
        await db.insert(profileSkills).values(skills.map((s: string) => ({ profileId: userId, skill: s })));
      }
    }
    if (Array.isArray(mentoringTopics)) {
      await db.delete(profileMentoringTopics).where(eq(profileMentoringTopics.profileId, userId));
      if (mentoringTopics.length > 0) {
        await db.insert(profileMentoringTopics).values(mentoringTopics.map((t: string) => ({ profileId: userId, topic: t })));
      }
    }
    if (Array.isArray(connectedRepos)) {
      await db.delete(profileConnectedRepos).where(eq(profileConnectedRepos.profileId, userId));
      if (connectedRepos.length > 0) {
        await db.insert(profileConnectedRepos).values(connectedRepos.map((r: string) => ({ profileId: userId, repoName: r })));
      }
    }

    res.json({ message: "Profile updated" });
  },

  /**
   * GET /api/profile/:username
   * Returns a public profile for any user by GitHub username.
   */
  async getByUsername(req: Request, res: Response) {
    const { username } = req.params as { username: string };

    const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1);
    if (!user) throw createError(404, "User not found");

    const [profile] = await db.select().from(profiles).where(eq(profiles.userId, user.id)).limit(1);
    if (!profile) throw createError(404, "Profile not found");

    if (profile.profileVisibility === "private") {
      throw createError(403, "This profile is private");
    }

    const [skills, mentoringTopics, connectedRepos] = await Promise.all([
      db.select().from(profileSkills).where(eq(profileSkills.profileId, user.id)),
      db.select().from(profileMentoringTopics).where(eq(profileMentoringTopics.profileId, user.id)),
      db.select().from(profileConnectedRepos).where(eq(profileConnectedRepos.profileId, user.id)),
    ]);

    res.json({
      profile: { ...profile, githubAccessToken: undefined },
      skills: skills.map((s) => s.skill),
      mentoringTopics: mentoringTopics.map((t) => t.topic),
      connectedRepos: connectedRepos.map((r) => r.repoName),
    });
  },
};
