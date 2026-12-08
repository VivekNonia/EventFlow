import { z } from "zod";
import { dateTimeSchema, httpUrlSchema, timezoneSchema, uuidSchema } from "./common.js";

const SUPPORTED_CURRENCIES = new Set(Intl.supportedValuesOf("currency"));
const uploadedCoverImageUrlSchema = z.string().regex(
  /^\/uploads\/event-covers\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:jpg|png|webp)$/i,
);
export const coverImageUrlSchema = z.string().trim().max(2048).refine((value) => {
  if (uploadedCoverImageUrlSchema.safeParse(value).success) return true;
  try {
    const protocol = new URL(value).protocol;
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}, "cover_image_url must use http or https or reference an uploaded event cover");

export const eventTypeSchema = z.enum(["in_person", "online", "hybrid"]);
export const visibilitySchema = z.enum(["public", "private"]);

const eventFieldsSchema = z.object({
  title: z.string().trim().max(240).optional(),
  short_description: z.string().trim().max(500).nullable().optional(),
  description: z.string().max(20_000).nullable().optional(),
  cover_image_url: coverImageUrlSchema.nullable().optional(),
  category: z.string().trim().max(120).nullable().optional(),
  event_type: eventTypeSchema.optional(),
  start_at: dateTimeSchema.optional(),
  end_at: dateTimeSchema.optional(),
  timezone: timezoneSchema.optional(),
  venue_name: z.string().trim().max(240).nullable().optional(),
  venue_address: z.string().trim().max(1_000).nullable().optional(),
  meeting_url: httpUrlSchema.nullable().optional(),
  capacity: z.number().int().positive().max(2_147_483_647).optional(),
  registration_opens_at: dateTimeSchema.nullable().optional(),
  registration_closes_at: dateTimeSchema.nullable().optional(),
  registration_fee_minor: z.number().int().nonnegative().max(2_147_483_647).optional(),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "currency must be a three-letter ISO code").refine((value) => {
    return SUPPORTED_CURRENCIES.has(value);
  }, "currency must be a supported ISO 4217 code").optional(),
  visibility: visibilitySchema.optional(),
}).strict();

export const eventCreateSchema = eventFieldsSchema;
export const eventPatchSchema = eventFieldsSchema.refine(
  (value) => Object.keys(value).length > 0,
  "At least one event field is required.",
);

export const eventIdParamsSchema = z.object({ id: uuidSchema }).strict();
export const attendanceParamsSchema = z.object({ id: uuidSchema, registrationId: uuidSchema }).strict();

const queryDate = z.string().trim().min(1).refine((value) => !Number.isNaN(Date.parse(value)), "must be a valid date").transform((value) => new Date(value));

export const eventDiscoveryQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  category: z.string().trim().max(120).optional(),
  start_date: queryDate.optional(),
  end_date: queryDate.optional(),
  date_from: queryDate.optional(),
  date_to: queryDate.optional(),
  event_type: eventTypeSchema.optional(),
  free_paid: z.enum(["free", "paid"]).optional(),
  // `price` is accepted as a small compatibility alias for clients that use
  // the shorter query name.
  price: z.enum(["free", "paid"]).optional(),
  free: z.enum(["true", "false"]).optional(),
  upcoming: z.enum(["true", "false"]).optional(),
  sort: z.enum(["upcoming", "newest", "oldest"]).default("upcoming"),
  page: z.coerce.number().int().positive().max(10_000).default(1),
  page_size: z.coerce.number().int().positive().max(100).default(20),
}).strict().refine(
  (value) => {
    const start = value.start_date ?? value.date_from;
    const end = value.end_date ?? value.date_to;
    return !start || !end || start <= end;
  },
  { path: ["end_date"], message: "end_date must be on or after start_date" },
);

export const registrationListQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  status: z.enum(["registered", "cancelled"]).optional(),
  page: z.coerce.number().int().positive().max(10_000).default(1),
  page_size: z.coerce.number().int().positive().max(100).default(20),
}).strict();

export const exportRegistrationQuerySchema = z.object({
  event_id: uuidSchema.optional(),
  status: z.enum(["registered", "cancelled"]).optional(),
  search: z.string().trim().max(200).optional(),
}).strict();

const calendarDateQuery = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "must be a YYYY-MM-DD date").refine(
  (value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  },
  "must be a valid calendar date",
);

export const exportEventsQuerySchema = z.object({
  event_id: uuidSchema.optional(),
  status: z.enum(["draft", "published", "cancelled", "completed"]).optional(),
  search: z.string().trim().max(200).optional(),
  from: calendarDateQuery.optional(),
  to: calendarDateQuery.optional(),
}).strict().refine(
  (value) => !value.from || !value.to || value.from <= value.to,
  { path: ["to"], message: "to must be on or after from" },
);

export const analyticsQuerySchema = z.object({
  from: calendarDateQuery.optional(),
  to: calendarDateQuery.optional(),
}).strict().refine(
  (value) => !value.from || !value.to || value.from <= value.to,
  { path: ["to"], message: "to must be on or after from" },
);

export const ownedEventQuerySchema = z.object({
  page: z.coerce.number().int().positive().max(10_000).default(1),
  page_size: z.coerce.number().int().positive().max(100).default(20),
}).strict();

export const activityQuerySchema = z.object({
  page: z.coerce.number().int().positive().max(10_000).default(1),
  page_size: z.coerce.number().int().positive().max(100).default(20),
}).strict();

export const attendanceBodySchema = z.object({
  marked_present: z.boolean().default(true),
}).strict().default(() => ({ marked_present: true }));

export const registrationCreateSchema = z.object({}).strict().default({});

export type EventCreateInput = z.infer<typeof eventCreateSchema>;
export type EventPatchInput = z.infer<typeof eventPatchSchema>;
export type EventDiscoveryQuery = z.infer<typeof eventDiscoveryQuerySchema>;
export type RegistrationListQuery = z.infer<typeof registrationListQuerySchema>;
export type ExportRegistrationQuery = z.infer<typeof exportRegistrationQuerySchema>;
export type ExportEventsQuery = z.infer<typeof exportEventsQuerySchema>;
export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>;
export type OwnedEventQuery = z.infer<typeof ownedEventQuerySchema>;
export type ActivityQuery = z.infer<typeof activityQuerySchema>;
export type AttendanceInput = z.infer<typeof attendanceBodySchema>;
