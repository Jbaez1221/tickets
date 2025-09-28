import { PrismaClient } from "@prisma/client";
import { CreateCommentSchema } from "../utils/validators";

const prisma = new PrismaClient();

export const CommentsController = {
  add: async (req: any, res: any) => {
    const id = Number(req.params.ticketId);
    const parsed = CreateCommentSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json(parsed.error.format());

    const ticket = await prisma.ticket.findUnique({ where: { id } });
    if (!ticket) return res.status(404).json({ message: "Ticket no existe" });

    const comment = await prisma.comment.create({
      data: {
        body: parsed.data.body,
        ticketId: id,
        authorId: req.user.id,
      },
    });

    res.status(201).json(comment);
  },
};
