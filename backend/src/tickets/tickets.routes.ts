import { Router } from "express";
import { TicketsController } from "./tickets.controller";
import { authMiddleware } from "../auth/auth.middleware";

export const ticketsRouter = Router();


ticketsRouter.use(authMiddleware);

ticketsRouter.get("/", TicketsController.list);
ticketsRouter.post("/", TicketsController.create);
ticketsRouter.get("/:id", TicketsController.getById);
ticketsRouter.patch("/:id", TicketsController.update);
ticketsRouter.delete("/:id", TicketsController.remove);
ticketsRouter.get("/:id/history", TicketsController.history);
ticketsRouter.put("/:id/reassign", TicketsController.reassign);
ticketsRouter.get("/:id/assignee-history", TicketsController.assigneeHistory);
ticketsRouter.get("/:id/status-history", TicketsController.statusHistory);
ticketsRouter.put("/:id", TicketsController.update); 
ticketsRouter.get("/:id/full-history", TicketsController.fullHistory);
ticketsRouter.get("/:id/history/filter", TicketsController.filteredHistory);
ticketsRouter.post("/:id/history/notes", TicketsController.addNote);

