import { Router } from "express";
import { ChatController } from "../controllers/chat.controller";
import { authenticate } from "../middleware/authenticate";

export const chatRouter = Router();

/** GET  /api/chat/sessions              — list chat sessions */
chatRouter.get("/sessions", authenticate, ChatController.listSessions);

/** POST /api/chat/sessions              — create a new chat session */
chatRouter.post("/sessions", authenticate, ChatController.createSession);

/** GET  /api/chat/sessions/:id/messages — get messages in a session */
chatRouter.get("/sessions/:id/messages", authenticate, ChatController.getMessages);

/** POST /api/chat/sessions/:id/messages — send a message in a session */
chatRouter.post("/sessions/:id/messages", authenticate, ChatController.sendMessage);

/** PUT  /api/chat/sessions/:id/end     — end a session */
chatRouter.put("/sessions/:id/end", authenticate, ChatController.endSession);

/** GET  /api/chat/global               — get global chat messages */
chatRouter.get("/global", authenticate, ChatController.getGlobal);

/** POST /api/chat/global               — post a global chat message */
chatRouter.post("/global", authenticate, ChatController.sendGlobal);
