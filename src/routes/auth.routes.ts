import { Router } from "express";
import { AuthController } from "../controllers/auth.controller";
import { authenticate } from "../middleware/authenticate";

export const authRouter = Router();

/** GET  /api/auth/github           — redirect to GitHub OAuth */
authRouter.get("/github", AuthController.redirectToGitHub);

/** GET  /api/auth/github/callback  — handle OAuth callback */
authRouter.get("/github/callback", AuthController.handleCallback);

/** GET  /api/auth/me               — return current user */
authRouter.get("/me", authenticate, AuthController.me);

/** POST /api/auth/select-role      — choose MAINTAINER or CONTRIBUTOR */
authRouter.post("/select-role", authenticate, AuthController.selectRole);
