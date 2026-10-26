import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireCsrf } from "../middleware/csrf.js";
import { validateBody, validateParams, validateQuery } from "../middleware/validate.js";
import {
  attendanceBodySchema,
  attendanceParamsSchema,
  eventCreateSchema,
  eventDiscoveryQuerySchema,
  eventIdParamsSchema,
  eventPatchSchema,
  ownedEventQuerySchema,
  registrationCreateSchema,
  registrationListQuerySchema,
} from "../schemas/events.js";
import * as eventController from "../controllers/events.js";
import * as registrationController from "../controllers/registrations.js";
import * as attendanceController from "../controllers/attendance.js";

export const eventsRouter = Router();

// Public discovery and event detail intentionally do not use optionalAuth:
// the DTO is the same for signed-in and anonymous callers.
eventsRouter.get("/", validateQuery(eventDiscoveryQuerySchema), eventController.discover);
eventsRouter.post("/", requireAuth, requireCsrf, validateBody(eventCreateSchema), eventController.create);
eventsRouter.get("/mine", requireAuth, validateQuery(ownedEventQuerySchema), eventController.mine);

eventsRouter.get("/:id/manage", requireAuth, validateParams(eventIdParamsSchema), eventController.manage);
eventsRouter.patch("/:id", requireAuth, requireCsrf, validateParams(eventIdParamsSchema), validateBody(eventPatchSchema), eventController.patch);
eventsRouter.post("/:id/publish", requireAuth, requireCsrf, validateParams(eventIdParamsSchema), eventController.publish);
eventsRouter.post("/:id/unpublish", requireAuth, requireCsrf, validateParams(eventIdParamsSchema), eventController.unpublish);
eventsRouter.post("/:id/cancel", requireAuth, requireCsrf, validateParams(eventIdParamsSchema), eventController.cancel);
eventsRouter.delete("/:id", requireAuth, requireCsrf, validateParams(eventIdParamsSchema), eventController.remove);

// `/me` is registered before the organizer collection route so it cannot be
// interpreted as an attendee id by a future route expansion.
eventsRouter.get("/:id/registrations/me", requireAuth, validateParams(eventIdParamsSchema), registrationController.mine);
eventsRouter.post("/:id/registrations", requireAuth, requireCsrf, validateParams(eventIdParamsSchema), validateBody(registrationCreateSchema), registrationController.create);
eventsRouter.delete("/:id/registrations/me", requireAuth, requireCsrf, validateParams(eventIdParamsSchema), registrationController.cancelMine);
eventsRouter.get("/:id/registrations", requireAuth, validateParams(eventIdParamsSchema), validateQuery(registrationListQuerySchema), registrationController.list);
eventsRouter.delete("/:id/registrations/:registrationId", requireAuth, requireCsrf, validateParams(attendanceParamsSchema), registrationController.cancelOwned);

const attendance = [requireAuth, requireCsrf, validateParams(attendanceParamsSchema), validateBody(attendanceBodySchema)];
eventsRouter.post("/:id/attendance/:registrationId", ...attendance, attendanceController.create);
eventsRouter.patch("/:id/attendance/:registrationId", ...attendance, attendanceController.patch);
eventsRouter.delete("/:id/attendance/:registrationId", requireAuth, requireCsrf, validateParams(attendanceParamsSchema), attendanceController.remove);
// Accept the resource-oriented spelling as well; both paths share the same
// ownership and attendee-data protections.
eventsRouter.post("/:id/registrations/:registrationId/attendance", ...attendance, attendanceController.create);
eventsRouter.patch("/:id/registrations/:registrationId/attendance", ...attendance, attendanceController.patch);
eventsRouter.delete("/:id/registrations/:registrationId/attendance", requireAuth, requireCsrf, validateParams(attendanceParamsSchema), attendanceController.remove);

eventsRouter.get("/:id", validateParams(eventIdParamsSchema), eventController.getPublic);
