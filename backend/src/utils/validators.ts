import { z } from "zod";

export const RegisterSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2),
  password: z.string().min(6),
});

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const CreateTicketSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(3),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  ownerId: z.number().int(),
  assigneeId: z.number().int().optional(),
  slaHours: z.number().int().min(1).max(720).optional(),
});

export const UpdateTicketSchema = z.object({
  title: z.string().min(3).optional(),
  description: z.string().min(3).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]).optional(),
  assigneeId: z.number().int().nullable().optional(),
});

export const CreateCommentSchema = z.object({
  body: z.string().min(1),
});
