import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { PrismaClient } from "@prisma/client";
import { authMiddleware } from "../auth/auth.middleware";

const prisma = new PrismaClient();
export const attachmentsRouter = Router({ mergeParams: true });

// Configuración de Multer (sube archivos a carpeta "uploads")
const uploadDir = path.join(__dirname, "../../uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const uniqueName = Date.now() + "-" + file.originalname;
    cb(null, uniqueName);
  },
});

const upload = multer({ storage });

// POST /tickets/:ticketId/attachments
attachmentsRouter.post(
  "/:ticketId/attachments",
  authMiddleware,
  upload.single("file"),
  async (req: any, res) => {
    const ticketId = Number(req.params.ticketId);

    const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
    if (!ticket) return res.status(404).json({ message: "Ticket no encontrado" });

    if (!req.file) return res.status(400).json({ message: "No se subió archivo" });

    const attachment = await prisma.attachment.create({
      data: {
        filename: req.file.originalname,
        url: `/uploads/${req.file.filename}`,
        mimeType: req.file.mimetype,
        ticketId,
      },
    });

    res.status(201).json(attachment);
  }
);
