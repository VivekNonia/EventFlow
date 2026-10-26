export type EventStatus = "published" | "draft" | "cancelled" | "completed";

export type EventRecord = {
  id: string;
  title: string;
  description: string;
  shortDescription?: string;
  category: string;
  date: string;
  time: string;
  startAt?: string;
  endAt?: string;
  location: string;
  venueName?: string | null;
  venueAddress?: string | null;
  meetingUrl?: string | null;
  coverImageUrl?: string | null;
  eventType?: "in_person" | "online" | "hybrid";
  timezone?: string;
  visibility?: "public" | "private";
  status: EventStatus;
  registrations: number;
  capacity: number;
  registrationFeeMinor?: number;
  currency?: string;
  color: "violet" | "blue" | "orange" | "green";
  isRegistrationOpen?: boolean;
  remainingCapacity?: number;
};

export type ActivityItem = {
  id: string;
  title: string;
  detail: string;
  time: string;
  icon: "calendar" | "user" | "check" | "edit";
};

export type { Json, NotificationPreferences, Profile, ProfileUpdate, UserPreferences } from "./database";
export type { ApiActivity, ApiAttendance, ApiErrorDetail, ApiErrorPayload, ApiEvent, ApiSession, ApiUser, ActivityResponse, AnalyticsCategoryBreakdown, AnalyticsComparison, AnalyticsEventBreakdown, AnalyticsSeriesPoint, AnalyticsSummary, AnalyticsSummaryValues, AttendanceResponse, AuthResponse, AuthSessionResponse, CsrfResponse, DashboardAnalytics, DashboardAnalyticsResponse, DashboardMetrics, DashboardMetricsResponse, EventListResponse, EventResponse, Pagination, PreferencesResponse, ProfileResponse, ApiRegistration, RegistrationListResponse, RegistrationResponse } from "./api";
