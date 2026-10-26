type WallParts = { date: string; time: string; milliseconds: number };

function parseWall(date: string, time: string, milliseconds = 0) {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const timeMatch = /^(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(time);
  if (!dateMatch || !timeMatch) throw new Error("Choose a valid event date and time.");
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const second = Number(timeMatch[3] ?? 0);
  const parsedMilliseconds = timeMatch[4] ? Number(timeMatch[4].padEnd(3, "0")) : milliseconds;
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59 || parsedMilliseconds > 999) throw new Error("Choose a valid event date and time.");
  return { year, month, day, hour, minute, second, milliseconds: parsedMilliseconds };
}

function formatParts(value: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: timezone }).formatToParts(value);
  const result = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return { year: Number(result.year), month: Number(result.month), day: Number(result.day), hour: Number(result.hour), minute: Number(result.minute), second: Number(result.second) };
}

function wallAsUtc(parts: ReturnType<typeof parseWall>) {
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}

function sameWall(a: ReturnType<typeof parseWall>, b: ReturnType<typeof formatParts>) {
  return a.year === b.year && a.month === b.month && a.day === b.day && a.hour === b.hour && a.minute === b.minute && a.second === b.second;
}

/**
 * Resolve a wall-clock time by round-tripping candidate offsets. DST gaps and
 * overlaps are rejected instead of silently changing the requested time.
 */
export function zonedDateTimeToIso(date: string, time: string, timezone: string, milliseconds = 0) {
  const wall = parseWall(date, time, milliseconds);
  const wallUtc = wallAsUtc(wall);
  const offsets = new Set<number>();
  for (const hours of [-48, -24, -12, -6, 0, 6, 12, 24, 48]) {
    const sample = new Date(wallUtc + hours * 60 * 60 * 1000);
    const shown = formatParts(sample, timezone);
    offsets.add(wallAsUtc({ ...shown, milliseconds: 0 }) - sample.getTime());
  }
  const candidates = [...offsets].map((offset) => new Date(wallUtc - offset)).filter((candidate) => sameWall(wall, formatParts(candidate, timezone)));
  if (candidates.length === 0) throw new Error("That local time does not exist in the selected timezone (often because of daylight saving time).");
  if (candidates.length > 1) throw new Error("That local time occurs twice in the selected timezone. Choose a different time.");
  return new Date(candidates[0].getTime() + wall.milliseconds).toISOString();
}

export function zonedDateTimeParts(value: string, timezone: string): WallParts {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) throw new Error("The event date is invalid.");
  const parts = formatParts(date, timezone);
  return { date: `${parts.year.toString().padStart(4, "0")}-${parts.month.toString().padStart(2, "0")}-${parts.day.toString().padStart(2, "0")}`, time: `${parts.hour.toString().padStart(2, "0")}:${parts.minute.toString().padStart(2, "0")}:${parts.second.toString().padStart(2, "0")}`, milliseconds: date.getUTCMilliseconds() };
}

export function dateTimeInTimezone(value: string, timezone: string) {
  return zonedDateTimeParts(value, timezone);
}
