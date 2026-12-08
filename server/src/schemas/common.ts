import { z } from "zod";

export function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export const timezoneSchema = z.string().trim().min(1).max(80).refine(isValidTimezone, "timezone must be a valid IANA timezone");

export const httpUrlSchema = z.string().trim().url().max(2048).refine(
  (value) => {
    const protocol = new URL(value).protocol;
    return protocol === "http:" || protocol === "https:";
  },
  "avatar_url must use http or https",
);

/** Date values are deliberately parsed at the HTTP boundary. Prisma then
 * receives Date instances, which keeps SQLite's numeric DateTime encoding
 * compatible with the installed trigger guards. */
export const dateTimeSchema = z.string().trim().min(1).refine(
  (value) => !Number.isNaN(Date.parse(value)),
  "must be a valid date-time",
).transform((value) => new Date(value));

export const uuidSchema = z.string().uuid();
