import { z } from "zod";
import { httpUrlSchema, timezoneSchema } from "./common.js";

export const profilePatchSchema = z.object({
  full_name: z.string().trim().min(1).max(160).nullable().optional(),
  organization_name: z.string().trim().min(1).max(160).nullable().optional(),
  avatar_url: httpUrlSchema.nullable().optional(),
  timezone: timezoneSchema.optional(),
}).strict().refine((value) => Object.keys(value).length > 0, { message: "At least one profile field is required." });

export type ProfilePatch = z.infer<typeof profilePatchSchema>;
