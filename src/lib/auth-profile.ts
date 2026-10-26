import type { ApiUser } from "../types/api";
import type { Profile } from "../types/database";

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function getDisplayName(user: ApiUser | null, profile?: Profile | null) {
  if (!user) return "Organizer";
  const fullName = stringValue(profile?.full_name);
  if (fullName) return fullName;
  return stringValue(user.email.split("@")[0]) || "Organizer";
}

export function getInitials(name: string) {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "EF";
  return parts.slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "EF";
}

export function getProfileEmail(user: ApiUser | null) {
  return user?.email ?? "";
}
