import { BarChart3, CalendarRange, Download, TrendingUp, UsersRound } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { KpiCard } from "../../components/dashboard/kpi-card";
import { PageHeader } from "../../components/layout/page-header";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/empty-state";
import { Input } from "../../components/ui/input";
import { Select } from "../../components/ui/select";
import { Skeleton } from "../../components/ui/skeleton";
import { downloadCsv, encodeExportQuery } from "../../services/csv-service";
import { eventService } from "../../services/event-service";
import type { AnalyticsSeriesPoint, DashboardAnalytics } from "../../types/api";
import { useToast } from "../../components/ui/toast";

type Preset = "7" | "30" | "90" | "custom";

function localDate(value = new Date()) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function rangeForDays(days: number) {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - (days - 1));
  return { from: localDate(from), to: localDate(to) };
}

function comparisonLabel(value: number | null) {
  if (value === null) return "Unavailable";
  return `${value > 0 ? "+" : ""}${value}%`;
}

function displayPercent(value: number | null) {
  return value === null ? "—" : `${value}%`;
}

export function DashboardAnalyticsPage() {
  const { toast } = useToast();
  const [preset, setPreset] = useState<Preset>("30");
  const [range, setRange] = useState(() => rangeForDays(30));
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (preset === "custom") return;
    setRange(rangeForDays(Number(preset)));
  }, [preset]);

  useEffect(() => {
    if (!range.from || !range.to || range.from > range.to) return;
    let active = true;
    setLoading(true);
    setError(null);
    void eventService.dashboardAnalytics(range.from, range.to)
      .then((result) => { if (active) setAnalytics(result); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "We could not load analytics."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [range, retry]);

  async function exportReport() {
    setExporting(true);
    try {
      await downloadCsv(`/exports/events.csv${encodeExportQuery({ from: range.from, to: range.to })}`, `event-report-${range.from}-${range.to}.csv`);
      toast("Download requested. Check your browser downloads.", "info");
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "The event report could not be downloaded.", "error");
    } finally {
      setExporting(false);
    }
  }

  if (loading && !analytics) return <div className="space-y-6"><Skeleton className="h-20 rounded-xl" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-36 rounded-xl" />)}</div><Skeleton className="h-80 rounded-xl" /></div>;
  if (error && !analytics) return <EmptyState title="Analytics could not be loaded" description={error} action={<Button variant="outline" onClick={() => setRetry((value) => value + 1)}>Try again</Button>} />;
  if (!analytics) return <EmptyState title="No analytics available" description="Choose a date range to load workspace analytics." />;

  const current = analytics.summary.current;
  const comparison = analytics.summary.comparison;
  return <div>
    <PageHeader eyebrow="Workspace / Analytics" title="Analytics" description="A live read on persisted events, registrations, capacity, and attendance." action={<Button variant="outline" loading={exporting} onClick={() => void exportReport()}><Download className="size-4" /> Export event report</Button>} />
    <Card className="mb-5"><CardContent className="flex flex-col gap-4 p-4 lg:flex-row lg:items-end lg:justify-between"><div className="flex items-center gap-2 text-xs font-semibold text-slate-500"><CalendarRange className="size-4 text-violet-500" /><span>Date range</span><Select className="w-auto" value={preset} onChange={(event) => setPreset(event.target.value as Preset)}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="custom">Custom range</option></Select></div>{preset === "custom" && <div className="grid w-full gap-3 sm:grid-cols-2 lg:max-w-md"><label className="text-xs font-semibold text-slate-500">From<Input type="date" value={range.from} onChange={(event) => setRange((value) => ({ ...value, from: event.target.value }))} /></label><label className="text-xs font-semibold text-slate-500">To<Input type="date" value={range.to} onChange={(event) => setRange((value) => ({ ...value, to: event.target.value }))} /></label></div>}<p className="text-xs text-slate-400">{analytics.range.from} → {analytics.range.to} · compared with {analytics.previous_range.from} → {analytics.previous_range.to}</p></CardContent></Card>
    {error && <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">{error}</div>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><AnalyticsKpi label="Events created" value={current.total_events} comparison={comparison.total_events} icon={<CalendarRange className="size-[18px]" />} /><AnalyticsKpi label="Registrations" value={current.total_registrations} comparison={comparison.total_registrations} icon={<UsersRound className="size-[18px]" />} accent="orange" /><AnalyticsKpi label="Attendance rate" value={displayPercent(current.attendance_rate_percent)} comparison={comparison.attendance_rate_percent} icon={<BarChart3 className="size-[18px]" />} accent="blue" /><AnalyticsKpi label="Capacity filled" value={displayPercent(current.fill_rate_percent)} comparison={comparison.fill_rate_percent} icon={<TrendingUp className="size-[18px]" />} accent="green" /></div>
    <div className="mt-6 grid gap-6 xl:grid-cols-[1.35fr_0.65fr]"><Card><CardHeader className="flex-row items-center justify-between"><div><CardTitle>History and trends</CardTitle><p className="mt-1 text-xs text-slate-500">Daily records in the selected UTC calendar range.</p></div><Badge tone={loading ? "orange" : "green"}>{loading ? "Loading…" : "Persisted data"}</Badge></CardHeader><CardContent><Series title="Events created" points={analytics.daily_series} field="events" /><div className="mt-8"><Series title="Registrations created" points={analytics.daily_series} field="registrations" /></div></CardContent></Card><Card><CardHeader><CardTitle>Status counts</CardTitle></CardHeader><CardContent><div className="space-y-5"><div><p className="mb-3 text-xs font-bold uppercase tracking-[0.1em] text-slate-400">Events</p><StatusRow label="Draft" value={analytics.status_counts.events.draft} /><StatusRow label="Published" value={analytics.status_counts.events.published} /><StatusRow label="Cancelled" value={analytics.status_counts.events.cancelled} /><StatusRow label="Completed" value={analytics.status_counts.events.completed} /></div><div><p className="mb-3 text-xs font-bold uppercase tracking-[0.1em] text-slate-400">Registrations</p><StatusRow label="Registered" value={analytics.status_counts.registrations.registered} /><StatusRow label="Cancelled" value={analytics.status_counts.registrations.cancelled} /></div></div></CardContent></Card></div>
    <div className="mt-6 grid gap-6 lg:grid-cols-2"><BreakdownCard title="Registrations by event" empty="No registration data in this range." items={analytics.registrations_by_event.map((item) => ({ label: item.title, value: item.registrations }))} /><BreakdownCard title="Category distribution" empty="No event categories in this range." items={analytics.category_distribution.map((item) => ({ label: item.category, value: item.events }))} /></div>
    <p className="mt-4 text-xs text-slate-400">Attendance uses active registrations for events that have ended. A dash means the comparison or rate has no valid denominator.</p>
  </div>;
}

function AnalyticsKpi({ label, value, comparison, icon, accent = "violet" }: { label: string; value: string | number; comparison: number | null; icon: ReactNode; accent?: "violet" | "blue" | "orange" | "green" }) {
  return <Card className="relative overflow-hidden p-5"><div className={`absolute right-0 top-0 h-24 w-24 translate-x-8 -translate-y-8 rounded-full ${accent === "violet" ? "bg-violet-100/70 dark:bg-violet-900/20" : accent === "blue" ? "bg-blue-100/70 dark:bg-blue-900/20" : accent === "orange" ? "bg-orange-100/70 dark:bg-orange-900/20" : "bg-emerald-100/70 dark:bg-emerald-900/20"}`} /><div className="relative flex items-start justify-between gap-3"><div><p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</p><p className="mt-3 font-display text-3xl font-bold tracking-[-0.06em] text-slate-950 dark:text-white">{value}</p><p className="mt-3 text-xs text-slate-400">{comparisonLabel(comparison)} <span>vs previous range</span></p></div><span className="flex size-10 items-center justify-center rounded-xl bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300">{icon}</span></div></Card>;
}

function Series({ title, points, field }: { title: string; points: AnalyticsSeriesPoint[]; field: "registrations" | "events" }) {
  const values = points.map((point) => point[field] ?? 0);
  const max = Math.max(...values, 1);
  return <div><h3 className="mb-4 text-xs font-bold uppercase tracking-[0.1em] text-slate-400">{title}</h3>{points.length === 0 ? <p className="text-sm text-slate-500">No history for this range.</p> : <div className="flex h-36 items-end gap-1.5">{points.map((point, index) => <div key={`${point.date}-${index}`} className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-2"><div className="relative w-full rounded-t bg-violet-300 transition group-hover:bg-violet-500 dark:bg-violet-800" style={{ height: `${Math.max(4, (values[index] / max) * 100)}%` }} title={`${point.date}: ${values[index]}`} /><span className="max-w-full truncate text-[9px] text-slate-400">{point.date.slice(5)}</span></div>)}</div>}</div>;
}

function StatusRow({ label, value }: { label: string; value: number }) {
  return <div className="flex items-center justify-between border-b border-slate-100 pb-2 text-sm last:border-0 dark:border-slate-800"><span className="text-slate-600 dark:text-slate-300">{label}</span><span className="font-bold text-slate-950 dark:text-white">{value}</span></div>;
}

function BreakdownCard({ title, empty, items }: { title: string; empty: string; items: Array<{ label: string; value: number }> }) {
  const max = Math.max(...items.map((item) => item.value), 1);
  return <Card><CardHeader><CardTitle>{title}</CardTitle></CardHeader><CardContent>{items.length === 0 ? <EmptyState title="Nothing to show" description={empty} /> : <div className="space-y-4">{items.map((item) => <div key={item.label}><div className="mb-1.5 flex justify-between text-xs"><span className="truncate text-slate-600 dark:text-slate-300">{item.label}</span><span className="font-bold text-slate-800 dark:text-slate-200">{item.value}</span></div><div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-2 rounded-full bg-violet-500" style={{ width: `${(item.value / max) * 100}%` }} /></div></div>)}</div>}</CardContent></Card>;
}
