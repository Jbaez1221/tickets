import { Router } from "express";
import { MetricsController } from "./metrics.controller";
import { authMiddleware } from "../auth/auth.middleware";

export const metricsRouter = Router();

metricsRouter.use(authMiddleware);

metricsRouter.get("/overview", MetricsController.overview);
metricsRouter.get("/by-agent", MetricsController.byAgent);
metricsRouter.get("/resolution", MetricsController.resolutionTimes);

