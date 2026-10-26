import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import * as dashboardController from "../controllers/dashboard.js";
import { validateQuery } from "../middleware/validate.js";
import { analyticsQuerySchema } from "../schemas/events.js";

export const dashboardRouter = Router();
dashboardRouter.get("/metrics", requireAuth, dashboardController.metrics);
dashboardRouter.get("/analytics", requireAuth, validateQuery(analyticsQuerySchema), dashboardController.analytics);
