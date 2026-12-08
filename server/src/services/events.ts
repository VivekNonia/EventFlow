import { Prisma, type Event, type PrismaClient } from "@prisma/client";
import { prisma } from "../db.js";
import { badRequest, conflict, forbidden, notFound } from "../errors.js";
import { isValidTimezone } from "../schemas/common.js";
import { coverImageUrlSchema, type EventCreateInput, type EventDiscoveryQuery, type EventPatchInput } from "../schemas/events.js";

type Db = PrismaClient | Prisma.TransactionClient;
type EventWithCount = Event & { _count?: { registrations: number } };

const DEFAULT_TIMEZONE = "Asia/Kolkata";
const SUPPORTED_EVENT_TYPES = new Set(["in_person", "online", "hybrid"]);
const SUPPORTED_VISIBILITIES = new Set(["public", "private"]);
const SUPPORTED_CURRENCIES = new Set(Intl.supportedValuesOf("currency"));

function iso(value: Date | null): string | null {
  return value?.toISOString() ?? null;
}

function isHttpUrl(value: string | null): boolean {
  if (!value) return false;
  try {
    const protocol = new URL(value).protocol;
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

function registrationPagination(page: number, pageSize: number, total: number) {
  return { page, page_size: pageSize, total, total_pages: Math.ceil(total / pageSize) };
}

function isRegistrationOpen(event: Event, now = new Date()): boolean {
  return event.status === "published"
    && event.visibility === "public"
    && event.startAt > now
    && (!event.registrationOpensAt || event.registrationOpensAt <= now)
    && (!event.registrationClosesAt || event.registrationClosesAt > now);
}

async function activeCounts(eventIds: string[], db: Db = prisma): Promise<Map<string, number>> {
  if (eventIds.length === 0) return new Map();
  const rows = await db.registration.groupBy({
    by: ["eventId"],
    where: { eventId: { in: eventIds }, status: "registered" },
    _count: { _all: true },
  });
  return new Map(rows.map((row) => [row.eventId, row._count._all]));
}

function publicEvent(event: Event, active: number) {
  return {
    id: event.id,
    slug: event.slug,
    title: event.title,
    short_description: event.shortDescription,
    description: event.description,
    cover_image_url: event.coverImageUrl,
    category: event.category,
    event_type: event.eventType,
    start_at: event.startAt.toISOString(),
    end_at: event.endAt.toISOString(),
    timezone: event.timezone,
    venue_name: event.venueName,
    venue_address: event.venueAddress,
    capacity: event.capacity,
    registration_opens_at: iso(event.registrationOpensAt),
    registration_closes_at: iso(event.registrationClosesAt),
    registration_fee_minor: event.registrationFeeMinor,
    currency: event.currency,
    visibility: event.visibility,
    status: event.status,
    created_at: event.createdAt.toISOString(),
    updated_at: event.updatedAt.toISOString(),
    is_registration_open: isRegistrationOpen(event),
    remaining_capacity: Math.max(0, event.capacity - active),
    registrations_count: Math.min(active, event.capacity),
  };
}

function ownedEvent(event: EventWithCount, active: number) {
  return {
    ...publicEvent(event, active),
    meeting_url: event.meetingUrl,
    organizer_id: event.organizerId,
    registrations_count: active,
    total_registration_records: event._count?.registrations ?? active,
  };
}

function assertDateRelationships(event: Pick<Event, "startAt" | "endAt" | "registrationOpensAt" | "registrationClosesAt">): void {
  if (event.endAt <= event.startAt) throw badRequest("end_at must be after start_at.");
  if (event.registrationOpensAt && event.registrationOpensAt > event.startAt) {
    throw badRequest("registration_opens_at must be on or before start_at.");
  }
  if (event.registrationClosesAt && event.registrationClosesAt > event.startAt) {
    throw badRequest("registration_closes_at must be on or before start_at.");
  }
  if (event.registrationOpensAt && event.registrationClosesAt && event.registrationOpensAt >= event.registrationClosesAt) {
    throw badRequest("registration_opens_at must be before registration_closes_at.");
  }
}

function assertPublishable(event: Event): void {
  if (!event.title.trim()) throw badRequest("A title is required before publishing.");
  if (!event.description?.trim()) throw badRequest("A nonblank description is required before publishing.");
  if (!event.category?.trim()) throw badRequest("A category is required before publishing.");
  if (!SUPPORTED_EVENT_TYPES.has(event.eventType)) throw badRequest("event_type is not supported.");
  if (event.startAt <= new Date()) throw badRequest("start_at must be in the future before publishing.");
  if (event.capacity <= 0) throw badRequest("capacity must be positive.");
  if (!isValidTimezone(event.timezone)) throw badRequest("timezone must be a valid IANA timezone.");
  assertDateRelationships(event);
  if ((event.eventType === "in_person" || event.eventType === "hybrid")
    && (!event.venueName?.trim() || !event.venueAddress?.trim())) {
    throw badRequest("In-person events require a venue name and venue address.");
  }
  if ((event.eventType === "online" || event.eventType === "hybrid") && !isHttpUrl(event.meetingUrl)) {
    throw badRequest("Online events require an http or https meeting_url.");
  }
  if (event.coverImageUrl && !coverImageUrlSchema.safeParse(event.coverImageUrl).success) {
    throw badRequest("cover_image_url must use http or reference an uploaded event cover.");
  }
  if (event.registrationClosesAt && event.registrationClosesAt <= new Date()) {
    throw badRequest("registration_closes_at must be in the future before publishing.");
  }
  if (!Number.isSafeInteger(event.registrationFeeMinor) || event.registrationFeeMinor < 0) {
    throw badRequest("registration_fee_minor must be a non-negative minor-unit integer.");
  }
   if (!/^[A-Z]{3}$/.test(event.currency) || !SUPPORTED_CURRENCIES.has(event.currency)) throw badRequest("currency must be a supported ISO 4217 code.");
  if (!SUPPORTED_VISIBILITIES.has(event.visibility)) throw badRequest("visibility is not supported.");
}

function mapDatabaseError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") throw conflict("An event with the same unique value already exists.");
    if (error.code === "P2025") throw notFound();
    if (error.code === "P2003") throw notFound();
    if (error.code === "P2010" && /Event is not currently eligible|Event capacity reached|capacity/i.test(error.message)) {
      throw conflict(/capacity/i.test(error.message) ? "This event is full." : "This event is not currently open for registration.");
    }
  }
  throw error;
}

async function ownedEventOrThrow(db: Db, eventId: string, userId: string): Promise<EventWithCount> {
  const event = await db.event.findUnique({ where: { id: eventId }, include: { _count: { select: { registrations: true } } } });
  if (!event) throw notFound("Event not found.");
  if (event.organizerId !== userId) throw forbidden("Only the event organizer can manage this event.");
  return event;
}

function inputData(input: EventCreateInput, startAt: Date, endAt: Date): Prisma.EventCreateInput {
  return {
    organizer: { connect: { id: "" } },
    title: input.title ?? "",
    shortDescription: input.short_description ?? null,
    description: input.description ?? null,
    coverImageUrl: input.cover_image_url ?? null,
    category: input.category ?? null,
    eventType: input.event_type ?? "online",
    startAt,
    endAt,
    timezone: input.timezone ?? DEFAULT_TIMEZONE,
    venueName: input.venue_name ?? null,
    venueAddress: input.venue_address ?? null,
    meetingUrl: input.meeting_url ?? null,
    capacity: input.capacity ?? 1,
    registrationOpensAt: input.registration_opens_at ?? null,
    registrationClosesAt: input.registration_closes_at ?? null,
    registrationFeeMinor: input.registration_fee_minor ?? 0,
    currency: input.currency ?? "INR",
    visibility: input.visibility ?? "public",
    status: "draft",
  };
}

export async function createEvent(userId: string, input: EventCreateInput) {
  const startAt = input.start_at ?? new Date(Date.now() + 24 * 60 * 60 * 1000);
  const endAt = input.end_at ?? new Date(startAt.getTime() + 60 * 60 * 1000);
  const data = inputData(input, startAt, endAt);
  data.organizer = { connect: { id: userId } };
  assertDateRelationships({ startAt, endAt, registrationOpensAt: data.registrationOpensAt as Date | null, registrationClosesAt: data.registrationClosesAt as Date | null });
  try {
    const event = await prisma.$transaction(async (tx) => {
      const created = await tx.event.create({ data });
      await tx.activityLog.create({ data: { actorId: userId, eventId: created.id, actionType: "event.created", metadata: "{}" } });
      return created;
    });
    return ownedEvent(event, 0);
  } catch (error) {
    mapDatabaseError(error);
  }
}

export async function discoverEvents(query: EventDiscoveryQuery) {
  const now = new Date();
  const price = query.free_paid ?? query.price ?? (query.free === "true" ? "free" : query.free === "false" ? "paid" : undefined);
  const from = query.start_date ?? query.date_from;
  const to = query.end_date ?? query.date_to;
  const where: Prisma.EventWhereInput = { status: "published", visibility: "public" };
  if (query.upcoming !== "false") where.startAt = { gt: now };
  if (from || to) where.startAt = { ...(where.startAt as Prisma.DateTimeFilter ?? {}), ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) };
  if (query.category) where.category = query.category;
  if (query.event_type) where.eventType = query.event_type;
  if (price === "free") where.registrationFeeMinor = 0;
  if (price === "paid") where.registrationFeeMinor = { gt: 0 };
  if (query.search) {
    where.OR = [
      { title: { contains: query.search } },
      { shortDescription: { contains: query.search } },
      { description: { contains: query.search } },
      { category: { contains: query.search } },
    ];
  }
  const skip = (query.page - 1) * query.page_size;
  const orderBy: Prisma.EventOrderByWithRelationInput = query.sort === "newest" ? { createdAt: "desc" } : query.sort === "oldest" ? { createdAt: "asc" } : { startAt: "asc" };
  const [events, total] = await Promise.all([
    prisma.event.findMany({ where, orderBy, skip, take: query.page_size }),
    prisma.event.count({ where }),
  ]);
  const counts = await activeCounts(events.map((event) => event.id));
  return { events: events.map((event) => publicEvent(event, counts.get(event.id) ?? 0)), pagination: registrationPagination(query.page, query.page_size, total) };
}

export async function getPublicEvent(eventId: string) {
  const event = await prisma.event.findFirst({ where: { id: eventId, status: "published", visibility: "public" } });
  if (!event) throw notFound("Event not found.");
  const counts = await activeCounts([event.id]);
  return { event: publicEvent(event, counts.get(event.id) ?? 0) };
}

export async function listOwnedEvents(userId: string, page: number, pageSize: number) {
  const where = { organizerId: userId };
  const [events, total] = await Promise.all([
    prisma.event.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize, include: { _count: { select: { registrations: true } } } }),
    prisma.event.count({ where }),
  ]);
  const counts = await activeCounts(events.map((event) => event.id));
  return { events: events.map((event) => ownedEvent(event, counts.get(event.id) ?? 0)), pagination: registrationPagination(page, pageSize, total) };
}

export async function getManageEvent(userId: string, eventId: string) {
  const event = await ownedEventOrThrow(prisma, eventId, userId);
  const counts = await activeCounts([event.id]);
  return { event: ownedEvent(event, counts.get(event.id) ?? 0) };
}

function mergedEvent(event: Event, input: EventPatchInput): Event {
  return {
    ...event,
    title: input.title ?? event.title,
    shortDescription: input.short_description !== undefined ? input.short_description : event.shortDescription,
    description: input.description !== undefined ? input.description : event.description,
    coverImageUrl: input.cover_image_url !== undefined ? input.cover_image_url : event.coverImageUrl,
    category: input.category !== undefined ? input.category : event.category,
    eventType: input.event_type ?? event.eventType,
    startAt: input.start_at ?? event.startAt,
    endAt: input.end_at ?? event.endAt,
    timezone: input.timezone ?? event.timezone,
    venueName: input.venue_name !== undefined ? input.venue_name : event.venueName,
    venueAddress: input.venue_address !== undefined ? input.venue_address : event.venueAddress,
    meetingUrl: input.meeting_url !== undefined ? input.meeting_url : event.meetingUrl,
    capacity: input.capacity ?? event.capacity,
    registrationOpensAt: input.registration_opens_at !== undefined ? input.registration_opens_at : event.registrationOpensAt,
    registrationClosesAt: input.registration_closes_at !== undefined ? input.registration_closes_at : event.registrationClosesAt,
    registrationFeeMinor: input.registration_fee_minor ?? event.registrationFeeMinor,
    currency: input.currency ?? event.currency,
    visibility: input.visibility ?? event.visibility,
  };
}

export async function updateOwnedEvent(userId: string, eventId: string, input: EventPatchInput) {
  const updated = await prisma.$transaction(async (tx) => {
    const current = await ownedEventOrThrow(tx, eventId, userId);
    if (current.status === "cancelled" || current.status === "completed") throw conflict("This event can no longer be edited.");
    const next = mergedEvent(current, input);
    assertDateRelationships(next);
    if (current.status === "published") assertPublishable(next);
    const event = await tx.event.update({ where: { id: eventId }, data: {
      title: next.title, shortDescription: next.shortDescription, description: next.description, coverImageUrl: next.coverImageUrl,
      category: next.category, eventType: next.eventType, startAt: next.startAt, endAt: next.endAt, timezone: next.timezone,
      venueName: next.venueName, venueAddress: next.venueAddress, meetingUrl: next.meetingUrl, capacity: next.capacity,
      registrationOpensAt: next.registrationOpensAt, registrationClosesAt: next.registrationClosesAt, registrationFeeMinor: next.registrationFeeMinor,
      currency: next.currency, visibility: next.visibility,
    } });
    await tx.activityLog.create({ data: { actorId: userId, eventId, actionType: "event.updated", metadata: "{}" } });
    return event;
  }).catch((error: unknown) => mapDatabaseError(error));
  const counts = await activeCounts([updated.id]);
  return { event: ownedEvent(updated, counts.get(updated.id) ?? 0) };
}

async function transition(userId: string, eventId: string, from: string, to: string, actionType: string) {
  const event = await prisma.$transaction(async (tx) => {
    const current = await ownedEventOrThrow(tx, eventId, userId);
    if (current.status !== from) throw conflict(`Only a ${from} event can be ${to}.`);
    if (to === "published") assertPublishable(current);
    const next = await tx.event.update({ where: { id: eventId }, data: { status: to } });
    await tx.activityLog.create({ data: { actorId: userId, eventId, actionType, metadata: "{}" } });
    return next;
  }).catch((error: unknown) => mapDatabaseError(error));
  const counts = await activeCounts([event.id]);
  return { event: ownedEvent(event, counts.get(event.id) ?? 0) };
}

export async function publishOwnedEvent(userId: string, eventId: string) {
  const event = await prisma.$transaction(async (tx) => {
    const current = await ownedEventOrThrow(tx, eventId, userId);
    if (current.status === "published") return current;
    if (current.status !== "draft") throw conflict("Only a draft event can be published.");
    assertPublishable(current);
    const published = await tx.event.update({ where: { id: eventId }, data: { status: "published" } });
    await tx.activityLog.create({ data: { actorId: userId, eventId, actionType: "event.published", metadata: "{}" } });
    return published;
  }).catch((error: unknown) => mapDatabaseError(error));
  const counts = await activeCounts([event.id]);
  return { event: ownedEvent(event, counts.get(event.id) ?? 0) };
}
export function unpublishOwnedEvent(userId: string, eventId: string) { return transition(userId, eventId, "published", "draft", "event.unpublished"); }
export function cancelOwnedEvent(userId: string, eventId: string) { return transition(userId, eventId, "published", "cancelled", "event.cancelled"); }

export async function deleteOwnedDraft(userId: string, eventId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const event = await ownedEventOrThrow(tx, eventId, userId);
    if (event.status !== "draft") throw conflict("Only a draft event can be deleted; cancel or unpublish it instead.");
    if ((event._count?.registrations ?? 0) > 0) throw conflict("A draft with registration records cannot be deleted.");
    await tx.event.delete({ where: { id: eventId } });
    await tx.activityLog.create({ data: { actorId: userId, actionType: "event.deleted", metadata: JSON.stringify({ event_id: eventId }) } });
  }).catch((error: unknown) => mapDatabaseError(error));
}

export async function eventForRegistration(eventId: string): Promise<Event> {
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) throw notFound("Event not found.");
  if (!isRegistrationOpen(event)) throw conflict("This event is not currently open for registration.");
  return event;
}

export { isRegistrationOpen, publicEvent, registrationPagination };
