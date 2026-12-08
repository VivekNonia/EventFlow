import { apiClient, ApiError } from "../lib/api-client";
import type {
  ActivityResponse,
  ApiActivity,
  ApiAttendance,
  ApiEvent,
  ApiRegistration,
  DashboardMetricsResponse,
  DashboardAnalyticsResponse,
  EventListResponse,
  EventResponse,
  RegistrationListResponse,
  RegistrationResponse,
} from "../types/api";
import type { ActivityItem, EventRecord } from "../types";

import { formatMinorCurrency } from "../lib/money";

export function formatEventFee(minor = 0, currency = "INR") {
  return minor > 0 ? formatMinorCurrency(minor, currency) : "Free";
}

export type EventListQuery = {
  search?: string;
  category?: string;
  page?: number;
  page_size?: number;
  sort?: "upcoming" | "newest" | "oldest";
  free_paid?: "free" | "paid";
  price?: "free" | "paid";
  free?: "true" | "false";
};

export type EventInput = {
  title?: string;
  short_description?: string | null;
  description?: string | null;
  cover_image_url?: string | null;
  category?: string | null;
  event_type?: "in_person" | "online" | "hybrid";
  start_at?: string;
  end_at?: string;
  timezone?: string;
  venue_name?: string | null;
  venue_address?: string | null;
  meeting_url?: string | null;
  capacity?: number;
  registration_fee_minor?: number;
  currency?: string;
  visibility?: "public" | "private";
};

export type RegistrationQuery = {
  search?: string;
  status?: "registered" | "cancelled";
  page?: number;
  page_size?: number;
};

const colors = ["violet", "blue", "orange", "green"] as const;

function eventColor(event: ApiEvent): EventRecord["color"] {
  const category = (event.category ?? "").toLowerCase();
  if (category.includes("network")) return "orange";
  if (category.includes("workshop")) return "green";
  if (category.includes("talk")) return "blue";
  return colors[Array.from(event.id).reduce((sum, character) => sum + character.charCodeAt(0), 0) % colors.length];
}

function datePart(value: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: undefined }).formatToParts(new Date(value));
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  } catch {
    return value.slice(0, 10);
  }
}

function datePartInTimeZone(value: string, timezone: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: timezone }).formatToParts(new Date(value));
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  } catch {
    return datePart(value);
  }
}

function timePart(value: string, timezone?: string) {
  try {
    return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: timezone }).format(new Date(value));
  } catch {
    return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date(value));
  }
}

export function toEventRecord(event: ApiEvent): EventRecord {
  const location = event.event_type === "online"
    ? "Online"
    : [event.venue_name, event.venue_address].filter(Boolean).join(", ") || "Location to be announced";
  return {
    id: event.id,
    title: event.title,
    description: event.description ?? event.short_description ?? "",
    shortDescription: event.short_description ?? undefined,
    category: event.category ?? "Other",
    date: datePartInTimeZone(event.start_at, event.timezone),
    time: timePart(event.start_at, event.timezone),
    startAt: event.start_at,
    endAt: event.end_at,
    location,
    venueName: event.venue_name,
    venueAddress: event.venue_address,
    meetingUrl: event.meeting_url,
    coverImageUrl: event.cover_image_url,
    eventType: event.event_type,
    timezone: event.timezone,
    visibility: event.visibility,
    status: event.status,
    registrations: event.registrations_count ?? event.total_registration_records ?? 0,
    capacity: event.capacity,
    registrationFeeMinor: event.registration_fee_minor,
    currency: event.currency,
    color: eventColor(event),
    isRegistrationOpen: event.is_registration_open,
    remainingCapacity: event.remaining_capacity,
  };
}

function unwrapEvent(response: EventResponse): EventRecord {
  return toEventRecord(response.event);
}

function encodeQuery(query: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const result = params.toString();
  return result ? `?${result}` : "";
}

export function activityToItem(activity: ApiActivity): ActivityItem {
  const title = activity.event?.title ?? "Workspace activity";
  const action = activity.action_type;
  const icon: ActivityItem["icon"] = action.startsWith("registration.") ? "user" : action.includes("published") || action.includes("attendance") ? "check" : action.includes("updated") || action.includes("profile") || action.includes("preferences") ? "edit" : "calendar";
  const detailByAction: Record<string, string> = {
    "event.created": "A new event draft was created.",
    "event.updated": "Event details were updated.",
    "event.published": "The event is now visible to the public.",
    "event.unpublished": "The event was moved back to draft.",
    "event.cancelled": "The event was cancelled.",
    "event.deleted": "The event draft was deleted.",
    "registration.created": "A new attendee registration was received.",
    "registration.reactivated": "A cancelled registration was reactivated.",
    "registration.cancelled": "An attendee cancelled their registration.",
    "registration.organizer_cancelled": "The organizer cancelled an attendee registration.",
    "registration.cancelled_by_organizer": "The organizer cancelled an attendee registration.",
    "attendance.marked": "An attendee was marked present.",
    "attendance.unmarked": "An attendance mark was removed.",
    "attendance.deleted": "An attendance record was deleted.",
    "attendance.corrected": "An attendance record was corrected.",
    "profile.created": "Organizer profile details were created.",
    "profile.updated": "Organizer profile details were updated.",
    "preferences.updated": "Workspace preferences were saved.",
    "notification_preferences.updated": "Notification preferences were saved.",
  };
  const labelByAction: Record<string, string> = {
    "event.created": "Event draft created",
    "event.updated": "Event details updated",
    "event.published": "Event published",
    "event.unpublished": "Event moved to draft",
    "event.cancelled": "Event cancelled",
    "event.deleted": "Event draft deleted",
    "registration.created": "Registration received",
    "registration.reactivated": "Registration reactivated",
    "registration.cancelled": "Registration cancelled",
    "registration.organizer_cancelled": "Organizer cancelled registration",
    "registration.cancelled_by_organizer": "Organizer cancelled registration",
    "attendance.marked": "Attendee marked present",
    "attendance.unmarked": "Attendance unmarked",
    "attendance.deleted": "Attendance record removed",
    "profile.created": "Organizer profile created",
    "profile.updated": "Organizer profile updated",
    "preferences.updated": "Workspace preferences saved",
    "notification_preferences.updated": "Notification preferences saved",
    "attendance.corrected": "Attendance corrected",
  };
  return {
    id: activity.id,
    title: labelByAction[action] ? `${labelByAction[action]} · ${title}` : action.startsWith("registration.") ? `Registration update · ${title}` : `${title} · ${action.replace(/^event\./, "")}`,
    detail: detailByAction[action] ?? "A workspace record changed.",
    time: new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(activity.created_at)),
    icon,
  };
}

async function listEvents(path: string): Promise<EventListResponse> {
  return apiClient.get<EventListResponse>(path);
}

export const eventService = {
  async listPublic(query: EventListQuery = {}) {
    const response = await listEvents(`/events${encodeQuery(query)}`);
    return { ...response, events: response.events.map(toEventRecord) };
  },

  async listMine(page = 1, pageSize = 100) {
    const response = await listEvents(`/events/mine${encodeQuery({ page, page_size: pageSize })}`);
    return { ...response, events: response.events.map(toEventRecord) };
  },

  async listAllMine(pageSize = 100) {
    const first = await this.listMine(1, pageSize);
    const events = [...first.events];
    for (let page = 2; page <= first.pagination.total_pages; page += 1) {
      const result = await this.listMine(page, pageSize);
      events.push(...result.events);
    }
    return { ...first, events };
  },

  async list() {
    const response = await this.listMine();
    return response.events;
  },

  async getById(id: string) {
    const response = await apiClient.get<EventResponse>(`/events/${id}`);
    return unwrapEvent(response);
  },

  async getManage(id: string) {
    const response = await apiClient.get<EventResponse>(`/events/${id}/manage`);
    return unwrapEvent(response);
  },

  async create(input: EventInput) {
    const response = await apiClient.post<EventResponse>("/events", input);
    return unwrapEvent(response);
  },

  async update(id: string, input: EventInput) {
    const response = await apiClient.patch<EventResponse>(`/events/${id}`, input);
    return unwrapEvent(response);
  },

  async uploadCoverImage(file: File) {
    const response = await apiClient.request<{ cover_image_url: string }>("/uploads/event-cover", {
      method: "POST",
      headers: { "Content-Type": file.type },
      body: file,
    });
    return response.cover_image_url;
  },

  async publish(id: string) {
    const response = await apiClient.post<EventResponse>(`/events/${id}/publish`);
    return unwrapEvent(response);
  },

  async unpublish(id: string) {
    const response = await apiClient.post<EventResponse>(`/events/${id}/unpublish`);
    return unwrapEvent(response);
  },

  async cancel(id: string) {
    const response = await apiClient.post<EventResponse>(`/events/${id}/cancel`);
    return unwrapEvent(response);
  },

  async remove(id: string) {
    await apiClient.delete<void>(`/events/${id}`);
  },

  async getMyRegistration(id: string) {
    try {
      const response = await apiClient.get<RegistrationResponse>(`/events/${id}/registrations/me`);
      return response.registration;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  },

  async register(id: string) {
    const response = await apiClient.post<RegistrationResponse>(`/events/${id}/registrations`, {});
    return response.registration;
  },

  async cancelRegistration(id: string) {
    const response = await apiClient.delete<RegistrationResponse>(`/events/${id}/registrations/me`);
    return response.registration;
  },

  async listRegistrations(id: string, query: RegistrationQuery = {}) {
    return apiClient.get<RegistrationListResponse>(`/events/${id}/registrations${encodeQuery(query)}`);
  },

  async cancelRegistrationForOrganizer(eventId: string, registrationId: string) {
    await apiClient.delete<void>(`/events/${eventId}/registrations/${registrationId}`);
  },

  async markAttendance(eventId: string, registrationId: string, markedPresent: boolean) {
    const response = await apiClient.post<{ attendance: ApiAttendance }>(`/events/${eventId}/attendance/${registrationId}`, { marked_present: markedPresent });
    return response.attendance;
  },

  async removeAttendance(eventId: string, registrationId: string) {
    await apiClient.delete<void>(`/events/${eventId}/attendance/${registrationId}`);
  },

  async dashboardMetrics() {
    const response = await apiClient.get<DashboardMetricsResponse>("/dashboard/metrics");
    return response.metrics;
  },

  async dashboardAnalytics(from: string, to: string) {
    return apiClient.get<DashboardAnalyticsResponse>(`/dashboard/analytics${encodeQuery({ from, to })}`);
  },

  async activity(page = 1, pageSize = 100) {
    const response = await apiClient.get<ActivityResponse>(`/activity${encodeQuery({ page, page_size: pageSize })}`);
    return { ...response, activity: response.activity.map(activityToItem) };
  },
};

export type { ApiRegistration };
