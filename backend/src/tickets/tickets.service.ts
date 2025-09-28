import { PrismaClient, TicketStatus } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Actualiza timestamps automáticamente según el cambio de estado del ticket
 */
export async function updateTimestampsOnStatusChange(id: number, newStatus: TicketStatus) {
  const now = new Date();
  const data: any = {};

  if (newStatus === "IN_PROGRESS") data.startedAt = now;
  if (newStatus === "RESOLVED") data.resolvedAt = now;
  if (newStatus === "CLOSED") data.closedAt = now;

  return prisma.ticket.update({ where: { id }, data });
}

/**
 * Genera un código de ticket único
 * Ejemplo: TCK-2025-00001
 */
export function makeTicketCode(sequence: number, year = new Date().getFullYear()) {
  return `TCK-${year}-${String(sequence).padStart(5, "0")}`;
}
