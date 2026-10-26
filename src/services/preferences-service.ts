import { apiClient } from "../lib/api-client";
import { databaseError } from "../lib/database-errors";
import type { UserPreferences } from "../types/database";
import type { PreferencesResponse } from "../types/api";

export type NotificationPreferences = {
  registration_activity?: boolean;
  event_reminders?: boolean;
  weekly_summary?: boolean;
};

export type PreferencesUpdate = {
  theme?: "light" | "dark";
  timezone?: string;
  notification_preferences?: NotificationPreferences;
};

export async function getPreferences(_userId: string): Promise<UserPreferences | null> {
  try {
    const response = await apiClient.get<PreferencesResponse>("/preferences");
    return response.preferences;
  } catch (error) {
    throw databaseError(error, "We could not load your preferences. Please try again.");
  }
}

export async function updatePreferences(_userId: string, update: PreferencesUpdate): Promise<UserPreferences> {
  const allowed: PreferencesUpdate = {};
  if (update.theme !== undefined) allowed.theme = update.theme;
  if (update.timezone !== undefined) allowed.timezone = update.timezone;
  if (update.notification_preferences !== undefined) {
    const notifications = update.notification_preferences;
    allowed.notification_preferences = {};
    if (notifications.registration_activity !== undefined) allowed.notification_preferences.registration_activity = notifications.registration_activity;
    if (notifications.event_reminders !== undefined) allowed.notification_preferences.event_reminders = notifications.event_reminders;
    if (notifications.weekly_summary !== undefined) allowed.notification_preferences.weekly_summary = notifications.weekly_summary;
  }

  try {
    const response = await apiClient.patch<PreferencesResponse>("/preferences", allowed);
    return response.preferences;
  } catch (error) {
    throw databaseError(error, "We could not save your preferences. Please try again.");
  }
}

export const upsertPreferences = updatePreferences;
