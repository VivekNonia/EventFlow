import { Activity, CalendarDays, Plus, Ticket, UsersRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/auth-context";
import { ActivityFeed } from "../../components/dashboard/activity-feed";
import { KpiCard } from "../../components/dashboard/kpi-card";
import { EventCard } from "../../components/events/event-card";
import { PageHeader } from "../../components/layout/page-header";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/empty-state";
import { Progress } from "../../components/ui/progress";
import { Skeleton } from "../../components/ui/skeleton";
import { eventService } from "../../services/event-service";
import type { DashboardMetrics } from "../../types/api";
import type { ActivityItem, EventRecord } from "../../types";
import { getDisplayName } from "../../lib/auth-profile";

export function DashboardHomePage() {
  const { user, profile } = useAuth();
  const displayName = getDisplayName(user, profile);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.all([eventService.dashboardMetrics(), eventService.listAllMine(), eventService.activity(1, 4)])
      .then(([nextMetrics, nextEvents, nextActivity]) => {
        if (!active) return;
        setMetrics(nextMetrics);
        setEvents(nextEvents.events);
        setActivity(nextActivity.activity);
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "We could not load your dashboard."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const dateLabel = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(new Date());
  if (loading) return <div className="space-y-6"><Skeleton className="h-24 rounded-xl" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-36 rounded-xl" />)}</div><Skeleton className="h-64 rounded-xl" /></div>;
  if (error || !metrics) return <EmptyState title="Dashboard could not be loaded" description={error ?? "Please try again."} action={<Button variant="outline" onClick={() => window.location.reload()}>Retry</Button>} />;

  const upcoming = events.filter((event) => event.status === "published" && event.startAt && new Date(event.startAt).getTime() > Date.now()).sort((left, right) => new Date(left.startAt ?? 0).getTime() - new Date(right.startAt ?? 0).getTime()).slice(0, 3);
  const capacityProgress = metrics.total_capacity > 0 ? Math.round((metrics.active_registrations / metrics.total_capacity) * 100) : 0;
  return <div>
    <PageHeader eyebrow={dateLabel} title={`Good morning, ${displayName}.`} description="Here’s the shape of your event workspace, from live records in the local backend." action={<Link to="/dashboard/events/new"><Button><Plus className="size-4" /> Create event</Button></Link>} />
    <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200"><span className="font-bold">Live workspace:</span> metrics, events, registrations, and activity are loaded from your local backend.</div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><KpiCard label="Total events" value={String(metrics.total_events)} change="Snapshot" trend="neutral" icon={<Ticket className="size-[18px]" />} accent="violet" /><KpiCard label="Published events" value={String(metrics.published_events)} change="Snapshot" trend="neutral" icon={<CalendarDays className="size-[18px]" />} accent="blue" /><KpiCard label="Active registrations" value={String(metrics.active_registrations)} change="Snapshot" trend="neutral" icon={<UsersRound className="size-[18px]" />} accent="orange" /><KpiCard label="Upcoming events" value={String(metrics.upcoming_events)} change="Snapshot" trend="neutral" icon={<Activity className="size-[18px]" />} accent="green" /></div>
    <div className="mt-6 grid gap-6 xl:grid-cols-[1.45fr_0.8fr]"><Card><CardHeader className="flex-row items-center justify-between"><div><CardTitle>Portfolio health</CardTitle><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Capacity and attendance across your events</p></div><Badge tone="violet">Live metrics</Badge></CardHeader><CardContent><div className="space-y-6"><div><div className="mb-2 flex justify-between text-xs"><span className="text-slate-600 dark:text-slate-300">Capacity filled</span><span className="font-bold text-slate-800 dark:text-slate-200">{metrics.fill_rate_percent === null ? "—" : `${metrics.fill_rate_percent}%`}</span></div><Progress value={capacityProgress} /></div><div className="grid gap-4 sm:grid-cols-3"><Metric label="Total capacity" value={metrics.total_capacity} /><Metric label="Checked in" value={metrics.checked_in_attendees} /><Metric label="Cancelled" value={Math.max(0, metrics.total_registrations - metrics.active_registrations)} /></div></div></CardContent></Card><Card><CardHeader className="flex-row items-center justify-between"><CardTitle>Recent activity</CardTitle><Link to="/dashboard/activity" className="text-xs font-semibold text-violet-600">View all</Link></CardHeader><CardContent>{activity.length > 0 ? <ActivityFeed items={activity} /> : <EmptyState title="No activity yet" description="Changes to your workspace will appear here." />}</CardContent></Card></div>
    <div className="mt-6"><div className="mb-4 flex items-center justify-between"><div><h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">Upcoming events</h2><p className="mt-1 text-xs text-slate-500">Your next published events.</p></div><Link to="/dashboard/events" className="text-xs font-semibold text-violet-600">View all</Link></div>{upcoming.length > 0 ? <div className="grid gap-5 lg:grid-cols-3">{upcoming.map((event) => <EventCard key={event.id} event={event} basePath="/dashboard/events" />)}</div> : <Card><EmptyState title="No upcoming events" description="Publish an event to see it here." action={<Link to="/dashboard/events/new"><Button size="sm">Create event</Button></Link>} /></Card>}</div>
  </div>;
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900"><p className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">{label}</p><p className="mt-1 font-display text-xl font-bold text-slate-950 dark:text-white">{value}</p></div>;
}
