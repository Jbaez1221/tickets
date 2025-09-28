import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

export const UsersController = {
  me: async (req: any, res: any) => {
    const me = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, email: true, name: true, role: true }
    });
    res.json(me);
  },

  list: async (_req: any, res: any) => {
    const users = await prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true }
    });
    res.json(users);
  },

  setRole: async (req: any, res: any) => {
    const { id } = req.params;
    const { role } = req.body as { role: Role };

    const updated = await prisma.user.update({
      where: { id: Number(id) },
      data: { role }
    });

    res.json({ id: updated.id, role: updated.role });
  },
};
