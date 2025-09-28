import express from "express";
import helmet from "helmet";
import cors from "cors";
import morgan from "morgan";
import { CONFIG } from "./config.js";
import { authRouter } from "./auth/auth.routes";
import { usersRouter } from "./users/users.routes";
import { ticketsRouter } from "./tickets/tickets.routes";
import { commentsRouter } from "./comments/comments.routes";
import { metricsRouter } from "./metrics/metrics.routes";
import { errorHandler } from "./middlewares/error.middleware";
import { attachmentsRouter } from "./tickets/attachments.routes";
import path from "path";


const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));


app.get("/health", (_req, res) => res.json({ ok: true }));
app.use("/auth", authRouter);
app.use("/users", usersRouter);
app.use("/tickets", ticketsRouter);
app.use("/tickets", commentsRouter);
app.use("/metrics", metricsRouter);
app.use("/tickets", attachmentsRouter);


app.use(errorHandler);


app.listen(CONFIG.PORT, () => {
console.log(`API escuchando en http://localhost:${CONFIG.PORT}`);
});