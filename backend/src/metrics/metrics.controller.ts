import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const MetricsController = {
  overview: async (_req: any, res: any) => {
    const [open, inProgress, resolved, closed] = await Promise.all([
      prisma.ticket.count({ where: { status: "OPEN" } }),
      prisma.ticket.count({ where: { status: "IN_PROGRESS" } }),
      prisma.ticket.count({ where: { status: "RESOLVED" } }),
      prisma.ticket.count({ where: { status: "CLOSED" } }),
    ]);

    const resolvedTickets = await prisma.ticket.findMany({
      where: { resolvedAt: { not: null } },
      select: { createdAt: true, resolvedAt: true },
    });

    const avgResolveHours = resolvedTickets.length
      ? Math.round(
          resolvedTickets
            .map(
              (t) =>
                (new Date(t.resolvedAt as any).getTime() - t.createdAt.getTime()) /
                36e5
            )
            .reduce((a, b) => a + b, 0) / resolvedTickets.length
        )
      : 0;

    res.json({ status: { open, inProgress, resolved, closed }, avgResolveHours });
  },

  byAgent: async (_req: any, res: any) => {
    const rows = await prisma.ticket.groupBy({
      by: ["assigneeId"],
      _count: { _all: true },
      _avg: { slaHours: true },
      where: { assigneeId: { not: null } },
    });

    const agents = await prisma.user.findMany({
      where: { id: { in: rows.map((r) => r.assigneeId!) } },
      select: { id: true, name: true },
    });

    const mapped = rows.map((r) => ({
      assigneeId: r.assigneeId,
      assigneeName: agents.find((a) => a.id === r.assigneeId)?.name ?? "(sin nombre)",
      tickets: r._count._all,
      avgSlaHours: r._avg.slaHours,
    }));

    res.json(mapped);
  },

  resolutionTimes: async (_req: any, res: any) => {
  const tickets = await prisma.ticket.findMany({
    where: { resolvedAt: { not: null }, assigneeId: { not: null } },
    include: {
      assignee: { select: { id: true, name: true } },
    },
  });

  if (tickets.length === 0) {
    return res.json({
      averageResolutionTimeHours: null,
      byAgent: [],
    });
  }

  // Promedio global
  const times = tickets.map((t) => {
    const diffMs =
      new Date(t.resolvedAt!).getTime() - new Date(t.createdAt).getTime();
    return diffMs / 36e5; // horas
  });
  const averageResolutionTimeHours =
    times.reduce((a, b) => a + b, 0) / times.length;

  // Agrupado por agente
  const byAgentMap: Record<
    number,
    { name: string; total: number; count: number }
  > = {};

  tickets.forEach((t) => {
    if (!t.assignee) return;
    const diffMs =
      new Date(t.resolvedAt!).getTime() - new Date(t.createdAt).getTime();
    const hours = diffMs / 36e5;

    if (!byAgentMap[t.assignee.id]) {
      byAgentMap[t.assignee.id] = { name: t.assignee.name, total: 0, count: 0 };
    }
    byAgentMap[t.assignee.id].total += hours;
    byAgentMap[t.assignee.id].count += 1;
  });

  const byAgent = Object.entries(byAgentMap).map(([id, d]) => ({
    agentId: Number(id),
    agentName: d.name,
    averageResolutionTimeHours: d.total / d.count,
    ticketsResolved: d.count,
  }));

  res.json({ averageResolutionTimeHours, byAgent });
},

};
