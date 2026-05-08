import { Router } from "express";
import { IssuesController } from "../controllers/issues.controller";
import { authenticate } from "../middleware/authenticate";

export const issuesRouter = Router();

/** GET    /api/issues           — list issues (with optional ?repoId, ?state, ?isPR filters) */
issuesRouter.get("/", authenticate, IssuesController.list);

/** GET    /api/issues/:id       — get a single issue */
issuesRouter.get("/:id", authenticate, IssuesController.getById);

/** GET    /api/issues/:id/details — fetch full body from GitHub if not cached */
issuesRouter.get("/:id/details", authenticate, IssuesController.getDetails);

/** POST   /api/issues/reply     — post a comment reply via GitHub API */
issuesRouter.post("/reply", authenticate, IssuesController.reply);

/** POST   /api/issues/save      — save an issue for later */
issuesRouter.post("/save", authenticate, IssuesController.save);
