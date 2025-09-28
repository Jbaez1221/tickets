import { PrismaClient, Role, Priority } from "@prisma/client";
import bcrypt from "bcryptjs";


const prisma = new PrismaClient();


async function main() {
const password = await bcrypt.hash("admin123", 10);


const [admin, agent, user] = await Promise.all([
prisma.user.upsert({
where: { email: "admin@acme.com" },
update: {},
create: { email: "admin@acme.com", name: "Admin", password, role: Role.ADMIN },
}),
prisma.user.upsert({
where: { email: "agente@acme.com" },
update: {},
create: { email: "agente@acme.com", name: "Agente 1", password, role: Role.AGENT },
}),
prisma.user.upsert({
where: { email: "usuario@acme.com" },
update: {},
create: { email: "usuario@acme.com", name: "Usuario 1", password, role: Role.USER },
}),
]);


await prisma.ticket.create({
data: {
code: "TCK-2025-00001",
title: "No puedo acceder al correo",
description: "Error de autenticación",
priority: Priority.HIGH,
creatorId: user.id,
ownerId: user.id,
assigneeId: agent.id,
slaHours: 24,
},
});
}


main().finally(async () => prisma.$disconnect());