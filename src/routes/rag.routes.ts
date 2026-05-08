import { Router } from "express";
import { RagController } from "../controllers/rag.controller";
import { authenticate } from "../middleware/authenticate";

export const ragRouter = Router();

/** POST /api/rag/index  — index a repository into the RAG store */
ragRouter.post("/index", authenticate, RagController.index);

/** POST /api/rag/chat   — ask a question against the RAG store */
ragRouter.post("/chat", authenticate, RagController.chat);

/** POST /api/rag/search — search the RAG store without conversation */
ragRouter.post("/search", authenticate, RagController.search);
