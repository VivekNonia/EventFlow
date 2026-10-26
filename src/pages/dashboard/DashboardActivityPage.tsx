import { Activity, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ActivityFeed } from "../../components/dashboard/activity-feed";
import { PageHeader } from "../../components/layout/page-header";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/empty-state";
import { Select } from "../../components/ui/select";
import { Skeleton } from "../../components/ui/skeleton";
import { eventService } from "../../services/event-service";
import type { ActivityItem, Pagination } from "../../types";

export function DashboardActivityPage() {
  const [filter, setFilter] = useState("All activity");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void eventService.activity(page, 20).then((result) => {
      if (!active) return;
      setItems(result.activity);
      setPagination(result.pagination);
    }).catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "We could not load activity."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, retry]);

  const filtered = useMemo(() => filter === "All activity" ? items : items.filter((item) => filter === "Events" ? ["calendar", "check", "edit"].includes(item.icon) : item.icon === "user"), [filter, items]);
  const totalPages = pagination?.total_pages ?? 1;

  return <div><PageHeader eyebrow="Workspace / Activity" title="Activity" description="A persisted trail of what changed across your events, registrations, attendance, profile, and preferences." /><Card>{loading ? <CardContent><Skeleton className="h-56" /></CardContent> : error ? <EmptyState title="Activity could not be loaded" description={error} action={<Button variant="outline" onClick={() => setRetry((value) => value + 1)}>Try again</Button>} /> : <><CardHeader className="flex-row flex-wrap items-center justify-between gap-3"><div><CardTitle>Recent activity</CardTitle><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Saved organizer audit records, newest first.</p></div><Select className="w-auto min-w-36" value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); }} aria-label="Filter activity"><option>All activity</option><option>Events</option><option>Registrations</option></Select></CardHeader><CardContent>{filtered.length > 0 ? <ActivityFeed items={filtered} /> : <EmptyState title="No matching activity" description="Saved changes to your events and registrations will appear here." />}<div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-800"><p className="text-xs text-slate-500">Page {pagination?.page ?? page} of {totalPages}</p><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}><ChevronLeft className="size-3.5" /> Previous</Button><Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>Next <ChevronRight className="size-3.5" /></Button></div></div></CardContent></>}</Card><Card className="mt-6 border-dashed"><div className="flex items-center gap-3 p-5"><span className="flex size-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800"><Activity className="size-4" /></span><p className="text-xs leading-5 text-slate-500 dark:text-slate-400">Activity is read from the persisted organizer audit log. It records saves and actions; it does not send notifications.</p></div></Card></div>;
}
