import { Router } from "express";
import { CommentsController } from "./comments.controller";
import { authMiddleware } from "../auth/auth.middleware";

export const commentsRouter = Router({ mergeParams: true });

commentsRouter.use(authMiddleware);

// POST /tickets/:ticketId/comments
commentsRouter.post("/:ticketId/comments", CommentsController.add);
