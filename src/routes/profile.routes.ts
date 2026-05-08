import { Router } from "express";
import { ProfileController } from "../controllers/profile.controller";
import { authenticate } from "../middleware/authenticate";

export const profileRouter = Router();

/** GET   /api/profile      — get current user's profile */
profileRouter.get("/", authenticate, ProfileController.get);

/** PUT   /api/profile      — update current user's profile */
profileRouter.put("/", authenticate, ProfileController.update);

/** GET   /api/profile/:username — get a public profile by username */
profileRouter.get("/:username", authenticate, ProfileController.getByUsername);
