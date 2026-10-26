import { Download, Grid2X2, List, Plus, Search, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { EventCard } from "../../components/events/event-card";
import { PageHeader } from "../../components/layout/page-header";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/empty-state";
import { Input } from "../../components/ui/input";
import { Select } from "../../components/ui/select";
import { Skeleton } from "../../components/ui/skeleton";
import { Table, TableWrap, Td, Th } from "../../components/ui/table";
import { Tabs } from "../../components/ui/tabs";
import { useToast } from "../../components/ui/toast";
import { encodeExportQuery, downloadCsv } from "../../services/csv-service";
import { eventService } from "../../services/event-service";
import type { EventRecord } from "../../types";
import { formatShortDate } from "../../lib/utils";

export function DashboardEventsPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("all");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("Newest first");
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void eventService.listAllMine()
      .then((result) => { if (active) setEvents(result.events); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "We could not load your events."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const tabs = [
    { label: "All events", value: "all", count: events.length },
    { label: "Published", value: "published", count: events.filter((event) => event.status === "published").length },
    { label: "Drafts", value: "draft", count: events.filter((event) => event.status === "draft").length },
    { label: "Cancelled", value: "cancelled", count: events.filter((event) => event.status === "cancelled").length },
  ];
  const filteredEvents = useMemo(() => [...events
    .filter((event) => (activeTab === "all" || event.status === activeTab) && `${event.title} ${event.category}`.toLowerCase().includes(query.toLowerCase()))
    .sort((left, right) => sort === "Most registrations" ? right.registrations - left.registrations : sort === "Oldest first" ? left.date.localeCompare(right.date) : right.date.localeCompare(left.date))], [activeTab, events, query, sort]);

  async function exportEvents() {
    setExporting(true);
    try {
      await downloadCsv(`/exports/events.csv${encodeExportQuery({ status: activeTab === "all" ? undefined : activeTab, search: query.trim() || undefined })}`, `events-${activeTab}.csv`);
      toast("Download requested. Check your browser downloads.", "info");
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "The event export could not be downloaded.", "error");
    } finally {
      setExporting(false);
    }
  }

  return <div>
     <PageHeader eyebrow="Workspace / Events" title="Your events" description="Plan, publish, and keep every event detail moving in one place." action={<div className="flex flex-wrap gap-2"><Button variant="outline" loading={exporting} onClick={() => void exportEvents()}><Download className="size-4" /> Export CSV</Button><Link to="/dashboard/events/new"><Button><Plus className="size-4" /> Create event</Button></Link></div>} />
    <Card className="p-4 sm:p-5"><div className="flex flex-col gap-4"><Tabs items={tabs} active={activeTab} onChange={setActiveTab} /><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="relative w-full sm:max-w-xs"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input className="pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search events" aria-label="Search your events" /></div><div className="flex items-center gap-2"><Select className="w-auto min-w-32" value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort events"><option>Newest first</option><option>Oldest first</option><option>Most registrations</option></Select><Button variant={view === "grid" ? "secondary" : "outline"} size="icon" onClick={() => setView("grid")} aria-label="Grid view"><Grid2X2 className="size-4" /></Button><Button variant={view === "list" ? "secondary" : "outline"} size="icon" onClick={() => setView("list")} aria-label="List view"><List className="size-4" /></Button></div></div></div>{error ? <EmptyState title="Events could not be loaded" description={error} icon={<SlidersHorizontal className="size-5" />} /> : loading ? <div className="mt-6 grid gap-5 lg:grid-cols-2"><Skeleton className="h-56 rounded-xl" /><Skeleton className="h-56 rounded-xl" /></div> : filteredEvents.length === 0 ? <EmptyState title="No events found" description="Try another search or create a new event draft." icon={<SlidersHorizontal className="size-5" />} action={<Link to="/dashboard/events/new"><Button>Create an event</Button></Link>} /> : view === "grid" ? <div className="mt-6 grid gap-5 lg:grid-cols-2">{filteredEvents.map((event) => <EventCard key={event.id} event={event} basePath="/dashboard/events" />)}</div> : <TableWrap className="mt-5"><Table><thead><tr><Th>Event</Th><Th>Status</Th><Th>Date</Th><Th>Registrations</Th><Th /></tr></thead><tbody>{filteredEvents.map((event) => <tr key={event.id}><Td><Link to={`/dashboard/events/${event.id}`} className="font-semibold text-slate-950 hover:text-violet-700 dark:text-white">{event.title}</Link><div className="text-xs text-slate-500">{event.category}</div></Td><Td>{event.status}</Td><Td>{formatShortDate(event.date)}</Td><Td>{event.registrations} / {event.capacity}</Td><Td><Link to={`/dashboard/events/${event.id}`} className="text-xs font-semibold text-violet-700">Open</Link></Td></tr>)}</tbody></Table></TableWrap>}</Card>
  </div>;
}
