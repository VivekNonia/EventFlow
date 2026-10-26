import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { validateQuery } from "../middleware/validate.js";
import { activityQuerySchema } from "../schemas/events.js";
import * as activityController from "../controllers/activity.js";

export const activityRouter = Router();
activityRouter.get("/", requireAuth, validateQuery(activityQuerySchema), activityController.list);
