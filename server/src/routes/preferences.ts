import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireCsrf } from "../middleware/csrf.js";
import { validateBody } from "../middleware/validate.js";
import { preferencesPatchSchema } from "../schemas/preferences.js";
import * as preferencesController from "../controllers/preferences.js";

export const preferencesRouter = Router();

preferencesRouter.get("/", requireAuth, preferencesController.get);

preferencesRouter.patch("/", requireAuth, requireCsrf, validateBody(preferencesPatchSchema), preferencesController.patch);
