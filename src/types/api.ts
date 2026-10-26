import type { EventStatus, EventType, Profile, ProfileUpdate, UserPreferences } from "./database";

export type ApiUser = {
  id: string;
  email: string;
  createdAt: string;
  updatedAt: string;
};

export type ApiSession = {
  expires_at?: string;
};

export type AuthResponse = {
  user: ApiUser;
  session: ApiSession;
};

export type AuthSessionResponse = {
  user: ApiUser | null;
  authenticated: boolean;
};

export type CsrfResponse = {
  csrfToken: string;
};

export type ProfileResponse = {
  profile: Profile;
};

export type ApiEvent = {
  id: string;
  organizer_id?: string;
  slug: string | null;
  title: string;
  short_description: string | null;
  description: string | null;
  cover_image_url: string | null;
  category: string | null;
  event_type: EventType;
  start_at: string;
  end_at: string;
  timezone: string;
  venue_name: string | null;
  venue_address: string | null;
  meeting_url?: string | null;
  capacity: number;
  registration_opens_at: string | null;
  registration_closes_at: string | null;
  registration_fee_minor: number;
  currency: string;
  visibility: "public" | "private";
  status: EventStatus;
  created_at: string;
  updated_at: string;
  is_registration_open?: boolean;
  remaining_capacity?: number;
  registrations_count?: number;
  total_registration_records?: number;
};

export type EventListResponse = {
  events: ApiEvent[];
  pagination: Pagination;
};

export type EventResponse = { event: ApiEvent };

export type Pagination = {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
};

export type ApiRegistration = {
  id: string;
  event_id: string;
  attendee_id: string;
  status: "registered" | "cancelled";
  registered_at: string;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
  meeting_url?: string | null;
  attendee?: {
    id: string;
    email: string;
    full_name: string | null;
    organization_name: string | null;
  };
  attendance?: ApiAttendance | null;
};

export type ApiAttendance = {
  id: string;
  registration_id: string;
  marked_present: boolean;
  marked_at: string | null;
  updated_at: string;
  attendee?: {
    id: string;
    email: string;
    full_name: string | null;
    organization_name: string | null;
  };
};

export type RegistrationResponse = { registration: ApiRegistration };

export type RegistrationListResponse = {
  registrations: ApiRegistration[];
  pagination: Pagination;
  counts?: {
    registered?: number;
    cancelled?: number;
    present?: number;
  };
};

export type AttendanceResponse = { attendance: ApiAttendance };

export type DashboardMetrics = {
  total_events: number;
  published_events: number;
  draft_events: number;
  cancelled_events: number;
  upcoming_events: number;
  active_registrations: number;
  total_registrations: number;
  checked_in_attendees: number;
  total_capacity: number;
  fill_rate_percent: number | null;
  trends: { events: number | null; registrations: number | null; attendance: number | null };
};

export type DashboardMetricsResponse = { metrics: DashboardMetrics };

export type AnalyticsComparison = number | null;

export type AnalyticsSummaryValues = {
  total_events: number;
  total_registrations: number;
  active_registrations: number;
  cancelled_registrations: number;
  capacity: number;
  capacity_registrations: number;
  checked_in_attendees: number;
  eligible_attendees: number;
  fill_rate_percent: number | null;
  attendance_rate_percent: number | null;
};

export type AnalyticsSummary = {
  current: AnalyticsSummaryValues;
  previous: AnalyticsSummaryValues;
  comparison: Record<keyof AnalyticsSummaryValues, AnalyticsComparison>;
};

export type AnalyticsSeriesPoint = {
  date: string;
  registrations?: number;
  events?: number;
  value?: number;
};

export type AnalyticsEventBreakdown = {
  event_id: string;
  title: string;
  registrations: number;
  active_registrations: number;
  cancelled_registrations: number;
};

export type AnalyticsCategoryBreakdown = {
  category: string;
  events: number;
};

export type DashboardAnalytics = {
  range: { from: string; to: string };
  previous_range: { from: string; to: string };
  timezone: "UTC";
  summary: AnalyticsSummary;
  daily_series: AnalyticsSeriesPoint[];
  status_counts: {
    events: { draft: number; published: number; cancelled: number; completed: number };
    registrations: { registered: number; cancelled: number };
  };
  registrations_by_event: AnalyticsEventBreakdown[];
  category_distribution: AnalyticsCategoryBreakdown[];
  breakdown_limit: number;
  registrations_by_event_total: number;
  category_distribution_total: number;
  breakdowns_truncated: {
    registrations_by_event: boolean;
    category_distribution: boolean;
  };
};

export type DashboardAnalyticsResponse = DashboardAnalytics;

export type ApiActivity = {
  id: string;
  action_type: string;
  metadata: Record<string, unknown>;
  created_at: string;
  actor: {
    id: string;
    email: string;
    full_name: string | null;
    organization_name: string | null;
  } | null;
  event: {
    id: string;
    title: string;
    status: EventStatus;
    visibility: "public" | "private";
  } | null;
};

export type ActivityResponse = {
  activity: ApiActivity[];
  pagination: Pagination;
};

export type PreferencesResponse = {
  preferences: UserPreferences;
};

export type ApiErrorDetail = {
  path?: Array<string | number>;
  message?: string;
};

export type ApiErrorPayload = {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
};

export type { ProfileUpdate };
