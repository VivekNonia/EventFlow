import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { validateQuery } from "../middleware/validate.js";
import { exportEventsQuerySchema, exportRegistrationQuerySchema } from "../schemas/events.js";
import * as exportController from "../controllers/exports.js";

export const exportsRouter = Router();
exportsRouter.head("/registrations.csv", requireAuth, validateQuery(exportRegistrationQuerySchema), exportController.headRegistrations);
exportsRouter.head("/attendance.csv", requireAuth, validateQuery(exportRegistrationQuerySchema), exportController.headAttendance);
exportsRouter.head("/events.csv", requireAuth, validateQuery(exportEventsQuerySchema), exportController.headEvents);
exportsRouter.get("/registrations.csv", requireAuth, validateQuery(exportRegistrationQuerySchema), exportController.registrations);
exportsRouter.get("/attendance.csv", requireAuth, validateQuery(exportRegistrationQuerySchema), exportController.attendance);
exportsRouter.get("/events.csv", requireAuth, validateQuery(exportEventsQuerySchema), exportController.events);
