import { Router } from "express";
import { UserController } from "../controllers/user.controller";
import { authenticate } from "../middleware/authenticate";

export const userRouter = Router();

/** GET /api/user/:username — get public user info by username */
userRouter.get("/:username", authenticate, UserController.getByUsername);
