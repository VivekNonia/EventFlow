import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireCsrf } from "../middleware/csrf.js";
import { validateBody } from "../middleware/validate.js";
import { profilePatchSchema } from "../schemas/profile.js";
import * as profileController from "../controllers/profile.js";

export const profileRouter = Router();

profileRouter.get("/", requireAuth, profileController.get);

profileRouter.patch("/", requireAuth, requireCsrf, validateBody(profilePatchSchema), profileController.patch);
