import { Router } from "express";
import { RepositoriesController } from "../controllers/repositories.controller";
import { authenticate } from "../middleware/authenticate";
import { requireRole } from "../middleware/requireRole";

export const repositoriesRouter = Router();

/** GET    /api/repositories              — list tracked repositories */
repositoriesRouter.get("/", authenticate, RepositoriesController.list);

/** POST   /api/repositories             — add a repository to track */
repositoriesRouter.post(
  "/",
  authenticate,
  requireRole("MAINTAINER"),
  RepositoriesController.add
);

/** DELETE /api/repositories/:id         — remove a tracked repository */
repositoriesRouter.delete(
  "/:id",
  authenticate,
  requireRole("MAINTAINER"),
  RepositoriesController.remove
);

/** GET    /api/repositories/contributor — list repos for contributor */
repositoriesRouter.get(
  "/contributor",
  authenticate,
  RepositoriesController.listForContributor
);
