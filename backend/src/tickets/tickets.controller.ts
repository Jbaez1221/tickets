import { PrismaClient, TicketStatus, Role } from "@prisma/client";
import { CreateTicketSchema, UpdateTicketSchema } from "../utils/validators";
import { getPagination } from "../utils/pagination";
import { makeTicketCode, updateTimestampsOnStatusChange } from "./tickets.service";

const prisma = new PrismaClient();

export const TicketsController = {
  list: async (req: any, res: any) => {
    const { skip, pageSize } = getPagination(req.query);
    const where: any = {};

    if (req.query.status) where.status = req.query.status;
    if (req.query.assigneeId) where.assigneeId = Number(req.query.assigneeId);
    if (req.query.ownerId) where.ownerId = Number(req.query.ownerId);

    const [items, total] = await Promise.all([
      prisma.ticket.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: pageSize,
        select: {
          id: true,
          code: true,
          title: true,
          status: true,
          priority: true,
          createdAt: true,
          assignee: { select: { id: true, name: true } },
          owner: { select: { id: true, name: true } },
        },
      }),
      prisma.ticket.count({ where }),
    ]);

    res.json({ items, total });
  },

  create: async (req: any, res: any) => {
    const parsed = CreateTicketSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json(parsed.error.format());

    const seq = (await prisma.ticket.count()) + 1;
    const code = makeTicketCode(seq);

    const data = await prisma.ticket.create({
      data: {
        code,
        title: parsed.data.title,
        description: parsed.data.description,
        priority: parsed.data.priority,
        creatorId: req.user.id,
        ownerId: parsed.data.ownerId,
        assigneeId: parsed.data.assigneeId,
        slaHours: parsed.data.slaHours ?? 48,
      },
      select: { id: true, code: true },
    });

    res.status(201).json(data);
  },

  getById: async (req: any, res: any) => {
    const id = Number(req.params.id);
    const ticket = await prisma.ticket.findUnique({
      where: { id },
      include: {
        assignee: { select: { id: true, name: true } },
        owner: { select: { id: true, name: true } },
        creator: { select: { id: true, name: true } },
        comments: {
          orderBy: { createdAt: "asc" },
          select: { id: true, body: true, createdAt: true, author: { select: { id: true, name: true } } },
        },
        attachments: true,
      },
    });

    if (!ticket) return res.status(404).json({ message: "No encontrado" });

    let timeToResolveHours: number | null = null;
    if (ticket.resolvedAt) {
      const diffMs = new Date(ticket.resolvedAt).getTime() - new Date(ticket.createdAt).getTime();
      timeToResolveHours = Math.round(diffMs / 36e5);
    }

    res.json({ ...ticket, timeToResolveHours });
  },

  update: async (req: any, res: any) => {
    const id = Number(req.params.id);
    const parsed = UpdateTicketSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json(parsed.error.format());

    const before = await prisma.ticket.findUnique({ where: { id } });
    if (!before) return res.status(404).json({ message: "No encontrado" });

    const me = req.user as { id: number; role: Role };
    const canEdit = me.role === "ADMIN" || me.role === "AGENT" || before.ownerId === me.id || before.assigneeId === me.id;
    if (!canEdit) return res.status(403).json({ message: "Sin permisos" });

    const updated = await prisma.ticket.update({ where: { id }, data: parsed.data });
    if (parsed.data.status) await updateTimestampsOnStatusChange(id, parsed.data.status as TicketStatus);
    
    await prisma.ticketHistory.create({
    data: {
      ticketId: id,
      from: before!.status,
      to: parsed.data.status,
      changedBy: me.id,
      note: `Estado cambiado de ${before!.status} a ${parsed.data.status}`,
    },
  });

  },

  remove: async (req: any, res: any) => {
    const id = Number(req.params.id);
    await prisma.ticket.delete({ where: { id } });
    res.json({ ok: true });
  },

history: async (req: any, res: any) => {
  const ticketId = Number(req.params.id);

  const history = await prisma.ticketHistory.findMany({
    where: { ticketId },
    orderBy: { changedAt: "asc" },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  });

  if (!history.length) {
    return res.status(404).json({ message: "Este ticket no tiene historial" });
  }

  // Normalizamos la respuesta
  const formatted = history.map((h) => ({
    id: h.id,
    type: h.actionType,
    from: h.from,
    to: h.to,
    note: h.note,
    changedBy: h.user,
    changedAt: h.changedAt,
  }));

  res.json(formatted);
},
reassign: async (req: any, res: any) => {
  const id = Number(req.params.id);
  const { newAssigneeId } = req.body || {};

  if (!newAssigneeId) {
    return res.status(400).json({ message: "Debes enviar newAssigneeId" });
  }

  const ticket = await prisma.ticket.findUnique({
    where: { id },
    include: { assignee: { select: { id: true, name: true } } },
  });

  if (!ticket) return res.status(404).json({ message: "Ticket no encontrado" });

  const me = req.user as { id: number; role: Role };
  if (me.role !== "ADMIN") {
    return res.status(403).json({ message: "Solo los administradores pueden reasignar tickets" });
  }

  // ✅ incluimos la relación assignee en el update
  const updatedTicket = await prisma.ticket.update({
    where: { id },
    data: { assigneeId: newAssigneeId },
    include: { assignee: { select: { id: true, name: true } } },
  });

  const note = `Reasignado de ${ticket.assignee?.name ?? "Nadie"} a ${updatedTicket.assignee?.name ?? "Nadie"}`;

  await prisma.ticketHistory.create({
    data: {
      ticketId: id,
      from: ticket.status,
      to: ticket.status,
      changedBy: me.id,
      note,
    },
  });

  res.json({ message: "Ticket reasignado con éxito", ticket: updatedTicket });
},

assigneeHistory: async (req: any, res: any) => {
  const id = Number(req.params.id);

  const history = await prisma.ticketHistory.findMany({
    where: {
      ticketId: id,
      note: { contains: "Reasignado" }, // 👈 filtramos solo reasignaciones
    },
    orderBy: { changedAt: "asc" },
    include: {
      user: { select: { id: true, name: true, email: true } }, // quién lo reasignó
    },
  });

  if (history.length === 0) {
    return res.status(404).json({ message: "Este ticket no tiene reasignaciones" });
  }

  res.json(history);
},

statusHistory: async (req: any, res: any) => {
  const id = Number(req.params.id);

  const history = await prisma.ticketHistory.findMany({
    where: {
      ticketId: id,
      note: { not: null }, // filtramos los que tengan notas
    },
    orderBy: { changedAt: "asc" },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  });

  // Si quieres filtrar solo cambios de estado explícitamente
  const statusHistory = history.filter(h => h.from !== h.to);

  if (statusHistory.length === 0) {
    return res.status(404).json({ message: "Este ticket no tiene cambios de estado" });
  }

  res.json(statusHistory);
},

fullHistory: async (req: any, res: any) => {
  const id = Number(req.params.id);

  const history = await prisma.ticketHistory.findMany({
    where: { ticketId: id },
    include: {
      user: { select: { id: true, name: true, email: true } }
    },
    orderBy: { changedAt: "asc" }
  });

  if (!history.length) {
    return res.status(404).json({ message: "Este ticket no tiene historial" });
  }

  // Versión legible (timeline)
  const timeline = history.map(h => {
    const date = new Date(h.changedAt).toLocaleString("es-ES");
    const actor = h.user?.name ?? "Desconocido";

    let action = h.note;
    if (!action) {
      if (h.from !== h.to) {
        action = `Estado cambiado de ${h.from} a ${h.to}`;
      } else {
        action = `Actualización sin cambio de estado`;
      }
    }

    return `${date} - ${actor}: ${action}`;
  });

  // Respuesta combinada
  res.json({
    ticketId: id,
    timeline,
    raw: history
  });
},

filteredHistory: async (req: any, res: any) => {
  const id = Number(req.params.id);
  const type = req.query.type as "assignee" | "status" | "all";

  // 📅 filtros de fechas (query params: from, to)
  const from = req.query.from ? new Date(req.query.from as string) : null;
  const to = req.query.to ? new Date(req.query.to as string) : null;

  const whereClause: any = { ticketId: id };
  if (from || to) {
    whereClause.changedAt = {};
    if (from) whereClause.changedAt.gte = from;
    if (to) whereClause.changedAt.lte = to;
  }

  const history = await prisma.ticketHistory.findMany({
    where: whereClause,
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { changedAt: "asc" }
  });

  if (!history.length) {
    return res.status(404).json({ message: "Este ticket no tiene historial con esos filtros" });
  }

  // 🔄 Filtrar por tipo
  let filtered = history;
  if (type === "assignee") {
    filtered = history.filter(h => h.note?.includes("Reasignado"));
  } else if (type === "status") {
    filtered = history.filter(h => h.from !== h.to);
  }

  // 📑 Timeline legible
  const timeline = filtered.map(h => {
    const date = new Date(h.changedAt).toLocaleString("es-ES");
    const actor = h.user?.name ?? "Desconocido";

    let action = h.note;
    if (!action) {
      if (h.from !== h.to) {
        action = `Estado cambiado de ${h.from} a ${h.to}`;
      } else {
        action = `Actualización sin cambio de estado`;
      }
    }

    return `${date} - ${actor}: ${action}`;
  });

  res.json({
    ticketId: id,
    filter: type ?? "all",
    from: from ?? null,
    to: to ?? null,
    timeline,
    raw: filtered
  });
},

addNote: async (req: any, res: any) => {
  const id = Number(req.params.id);
  const { note } = req.body;

  if (!note || note.trim() === "") {
    return res.status(400).json({ message: "La nota no puede estar vacía" });
  }

  const ticket = await prisma.ticket.findUnique({ where: { id } });
  if (!ticket) return res.status(404).json({ message: "Ticket no encontrado" });

  const me = req.user;

  // Guardar en historial
  const history = await prisma.ticketHistory.create({
    data: {
      ticketId: id,
      changedBy: me.id,
      note,
      actionType: "NOTE",
    },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  });

  res.status(201).json(history);
},








};
