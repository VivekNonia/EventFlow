export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Profile = {
  id: string;
  user_id: string;
  full_name: string | null;
  organization_name: string | null;
  avatar_url: string | null;
  timezone: string;
  created_at: string;
  updated_at: string;
};

export type ProfileUpdate = {
  full_name?: string | null;
  organization_name?: string | null;
  avatar_url?: string | null;
  timezone?: string;
};

export type UserPreferences = {
  id: string;
  user_id: string;
  theme: "light" | "dark";
  timezone: string;
  notification_preferences: Json;
  created_at: string;
  updated_at: string;
};

export type NotificationPreferences = {
  registration_activity?: boolean;
  event_reminders?: boolean;
  weekly_summary?: boolean;
};

export type EventStatus = "draft" | "published" | "cancelled" | "completed";
export type EventType = "in_person" | "online" | "hybrid";

export type BackendEvent = {
  id: string;
  organizer_id: string;
  title: string;
  slug: string | null;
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
  meeting_url: string | null;
  capacity: number;
  registration_opens_at: string | null;
  registration_closes_at: string | null;
  registration_fee_minor: number;
  currency: string;
  visibility: "public" | "private";
  status: EventStatus;
  created_at: string;
  updated_at: string;
};
