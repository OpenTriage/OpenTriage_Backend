import { Router } from "express";
import { MentorController } from "../controllers/mentor.controller";
import { authenticate } from "../middleware/authenticate";

export const mentorRouter = Router();

/** GET  /api/mentor           — list available mentors */
mentorRouter.get("/", authenticate, MentorController.list);

/** GET  /api/mentor/matches   — get AI-suggested mentor matches for current user */
mentorRouter.get("/matches", authenticate, MentorController.getMatches);

/** POST /api/mentor/register  — register as a mentor */
mentorRouter.post("/register", authenticate, MentorController.register);

/** PUT  /api/mentor/:id       — update mentor profile */
mentorRouter.put("/:id", authenticate, MentorController.update);

/** POST /api/mentor/request   — request mentorship */
mentorRouter.post("/request", authenticate, MentorController.requestMentorship);

/** PUT  /api/mentor/request/:id — accept or decline a mentorship request */
mentorRouter.put("/request/:id", authenticate, MentorController.respondToRequest);

/** POST /api/mentor/rate      — rate a completed session */
mentorRouter.post("/rate", authenticate, MentorController.rate);
