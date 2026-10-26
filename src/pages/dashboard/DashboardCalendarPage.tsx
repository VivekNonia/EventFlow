import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/auth-context";
import { PageHeader } from "../../components/layout/page-header";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/empty-state";
import { Skeleton } from "../../components/ui/skeleton";
import { dateTimeInTimezone } from "../../lib/timezone";
import { dateOnlyUtc } from "../../lib/utils";
import { eventService } from "../../services/event-service";
import { usePreferences } from "../../hooks/use-preferences";
import type { EventRecord } from "../../types";

const statusTone = { published: "green", draft: "orange", cancelled: "rose", completed: "neutral" } as const;
const pad = (value: number) => String(value).padStart(2, "0");

function dateKey(year: number, month: number, day: number) {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

function eventDateInTimezone(event: EventRecord, timezone: string) {
  if (event.startAt) {
    try { return dateTimeInTimezone(event.startAt, timezone).date; } catch { /* fall through to persisted date */ }
  }
  return event.date;
}

function eventTimeInTimezone(event: EventRecord, timezone: string) {
  if (event.startAt) {
    try {
      const value = dateTimeInTimezone(event.startAt, timezone).time;
      return value.slice(0, 5);
    } catch { /* fall through to persisted time */ }
  }
  return event.time;
}

export function DashboardCalendarPage() {
  const { user } = useAuth();
  const { preferences, loading: preferencesLoading, error: preferencesError } = usePreferences(user?.id ?? null);
  const workspaceTimezone = preferences?.timezone || "UTC";
  const [month, setMonth] = useState(() => new Date());
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void eventService.listAllMine().then((result) => { if (active) setEvents(result.events); }).catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "We could not load your calendar."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry]);

  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const cells = Array.from({ length: Math.ceil((firstDay + daysInMonth) / 7) * 7 }, (_, index) => index - firstDay + 1);
  const monthEvents = useMemo(() => events.filter((event) => {
    const date = dateOnlyUtc(eventDateInTimezone(event, workspaceTimezone));
    return date.getUTCFullYear() === month.getFullYear() && date.getUTCMonth() === month.getMonth();
  }).sort((left, right) => new Date(left.startAt ?? `${left.date}T00:00:00Z`).getTime() - new Date(right.startAt ?? `${right.date}T00:00:00Z`).getTime()), [events, month, workspaceTimezone]);
  const eventsForDay = (day: number) => monthEvents.filter((event) => dateOnlyUtc(eventDateInTimezone(event, workspaceTimezone)).getUTCDate() === day);
  const monthName = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(month.getFullYear(), month.getMonth(), 1)));
  const today = dateTimeInTimezone(new Date().toISOString(), workspaceTimezone).date;

  function changeMonth(amount: number) { setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1)); }
  function goToday() { setMonth(new Date()); }
  function createLink(date: string) { return `/dashboard/events/new?date=${encodeURIComponent(date)}&timezone=${encodeURIComponent(workspaceTimezone)}`; }

  const timezoneLabel = preferencesError ? `${workspaceTimezone} (preference unavailable)` : preferencesLoading ? `${workspaceTimezone} (loading preference)` : workspaceTimezone;
  return <div><PageHeader eyebrow="Workspace / Calendar" title="Calendar" description="A planning view of every persisted event, positioned in your workspace timezone." action={<Link to={createLink(dateKey(month.getFullYear(), month.getMonth(), 1))}><Button><Plus className="size-4" /> Create event</Button></Link>} /><Card className="overflow-hidden">{error ? <EmptyState title="Calendar could not be loaded" description={error} action={<Button variant="outline" onClick={() => setRetry((value) => value + 1)}>Try again</Button>} /> : <><div className="flex flex-col gap-4 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-slate-800"><div><p className="font-display text-lg font-bold text-slate-950 dark:text-white">{monthName}</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{monthEvents.length} event{monthEvents.length === 1 ? "" : "s"} this month · {timezoneLabel}</p></div><div className="flex gap-1"><Button size="icon" variant="outline" onClick={() => changeMonth(-1)} aria-label="Previous month"><ChevronLeft className="size-4" /></Button><Button size="sm" variant="outline" onClick={goToday}>Today</Button><Button size="icon" variant="outline" onClick={() => changeMonth(1)} aria-label="Next month"><ChevronRight className="size-4" /></Button></div></div>{loading ? <div className="p-6"><Skeleton className="h-96" /></div> : <>
        <div className="p-4 md:hidden">{monthEvents.length === 0 ? <EmptyState title="No events this month" description="Create an event to add it to this month." action={<Link to={createLink(dateKey(month.getFullYear(), month.getMonth(), 1))}><Button size="sm"><Plus className="size-4" /> Create event</Button></Link>} /> : <div className="space-y-3">{monthEvents.map((event) => <Link key={event.id} to={`/dashboard/events/${event.id}`} className="block rounded-xl border border-slate-200 p-4 transition hover:border-violet-300 dark:border-slate-800 dark:hover:border-violet-700"><div className="flex items-center justify-between gap-3"><div><p className="font-semibold text-slate-950 dark:text-white">{event.title}</p><p className="mt-1 text-xs text-slate-500">{eventDateInTimezone(event, workspaceTimezone)} · {eventTimeInTimezone(event, workspaceTimezone)}</p></div><Badge tone={statusTone[event.status]}>{event.status}</Badge></div></Link>)}</div>}</div>
        <div className="hidden overflow-x-auto md:block"><div className="min-w-[680px]"><div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <div key={day} className="px-3 py-3 text-center text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">{day}</div>)}</div><div className="grid grid-cols-7">{cells.map((day, index) => { const currentDay = day >= 1 && day <= daysInMonth; const key = currentDay ? dateKey(month.getFullYear(), month.getMonth(), day) : ""; const dayEvents = currentDay ? eventsForDay(day) : []; const isToday = key === today; return <div key={`${day}-${index}`} className={`min-h-28 border-b border-r border-slate-100 p-2 dark:border-slate-800 ${!currentDay ? "bg-slate-50/60 dark:bg-slate-950/40" : ""}`}><div className="flex items-center justify-between"><span className={`flex size-7 items-center justify-center rounded-full text-xs font-bold ${isToday ? "bg-violet-600 text-white" : currentDay ? "text-slate-600 dark:text-slate-300" : "text-slate-300"}`}>{currentDay ? day : ""}</span>{currentDay && <Link to={createLink(key)} className="flex size-7 items-center justify-center rounded-full text-slate-400 hover:bg-violet-50 hover:text-violet-700 dark:hover:bg-violet-950/40 dark:hover:text-violet-300" aria-label={`Create event on ${key}`}><Plus className="size-3.5" /></Link>}</div><div className="mt-2 space-y-1.5">{dayEvents.map((event) => <Link key={event.id} to={`/dashboard/events/${event.id}`} className="block rounded-md border border-slate-200 bg-white p-1.5 hover:border-violet-300 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-violet-700"><div className="flex items-center justify-between gap-1"><span className="truncate text-[10px] font-semibold text-slate-700 dark:text-slate-200">{event.title}</span><Badge tone={statusTone[event.status]} className="px-1.5 py-0 text-[9px]">{event.status}</Badge></div><p className="mt-0.5 text-[9px] text-slate-400">{eventTimeInTimezone(event, workspaceTimezone)}</p></Link>)}</div></div>; })}</div></div></div>
      </>}</>}</Card></div>;
}
