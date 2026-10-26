import { apiClient } from "../lib/api-client";
import { databaseError } from "../lib/database-errors";
import type { Profile, ProfileUpdate } from "../types/database";
import type { ProfileResponse } from "../types/api";

export type EditableProfileUpdate = Pick<ProfileUpdate, "full_name" | "organization_name" | "avatar_url" | "timezone">;

export async function getProfile(_userId: string): Promise<Profile | null> {
  try {
    const response = await apiClient.get<ProfileResponse>("/profile");
    return response.profile;
  } catch (error) {
    throw databaseError(error, "We could not load your profile. Please try again.");
  }
}

export async function ensureMyProfile(): Promise<Profile> {
  try {
    const response = await apiClient.get<ProfileResponse>("/profile");
    return response.profile;
  } catch (error) {
    throw databaseError(error, "We could not restore your profile. Please try again.");
  }
}

export async function updateProfile(_userId: string, update: EditableProfileUpdate): Promise<Profile> {
  const allowed: EditableProfileUpdate = {};
  if (update.full_name !== undefined) allowed.full_name = update.full_name;
  if (update.organization_name !== undefined) allowed.organization_name = update.organization_name;
  if (update.avatar_url !== undefined) allowed.avatar_url = update.avatar_url;
  if (update.timezone !== undefined) allowed.timezone = update.timezone;

  try {
    const response = await apiClient.patch<ProfileResponse>("/profile", allowed);
    return response.profile;
  } catch (error) {
    throw databaseError(error, "We could not save your profile. Please try again.");
  }
}
