import { Router } from "express";
import { MessagesController } from "../controllers/messages.controller";
import { authenticate } from "../middleware/authenticate";

export const messagesRouter = Router();

/** GET  /api/messages           — list direct messages for current user */
messagesRouter.get("/", authenticate, MessagesController.list);

/** POST /api/messages           — send a direct message */
messagesRouter.post("/", authenticate, MessagesController.send);

/** PUT  /api/messages/:id/read  — mark a message as read */
messagesRouter.put("/:id/read", authenticate, MessagesController.markRead);

/** PUT  /api/messages/:id       — edit a message */
messagesRouter.put("/:id", authenticate, MessagesController.edit);

/** DELETE /api/messages/:id     — delete a message */
messagesRouter.delete("/:id", authenticate, MessagesController.remove);
