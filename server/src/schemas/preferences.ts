import { z } from "zod";
import { timezoneSchema } from "./common.js";

const notificationPreferencesSchema = z.object({
  registration_activity: z.boolean().optional(),
  event_reminders: z.boolean().optional(),
  weekly_summary: z.boolean().optional(),
}).strict();

export const preferencesPatchSchema = z.object({
  theme: z.enum(["light", "dark"]).optional(),
  timezone: timezoneSchema.optional(),
  notification_preferences: notificationPreferencesSchema.optional(),
}).strict().refine((value) => Object.keys(value).length > 0, { message: "At least one preference field is required." });

export type PreferencesPatch = z.infer<typeof preferencesPatchSchema>;
