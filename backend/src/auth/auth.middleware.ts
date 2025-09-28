import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { CONFIG } from "../config";

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Falta token" });
  }

  try {
    const token = header.slice(7); // quitar "Bearer "
    const payload = jwt.verify(token, CONFIG.JWT_SECRET) as { id: number; role: string };
    (req as any).user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Token inválido" });
  }
}
