import { Router } from "express";
import { UsersController } from "./users.controller";
import { authMiddleware } from "../auth/auth.middleware";
import { requireRole } from "../middlewares/rbac.middleware";
import { Role } from "@prisma/client";

export const usersRouter = Router();

usersRouter.get("/me", authMiddleware, UsersController.me);
usersRouter.get("/", authMiddleware, requireRole(Role.ADMIN), UsersController.list);
usersRouter.patch("/:id/role", authMiddleware, requireRole(Role.ADMIN), UsersController.setRole);
