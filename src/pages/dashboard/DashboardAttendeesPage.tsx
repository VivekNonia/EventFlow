import { Check, ChevronLeft, ChevronRight, Download, Search, UsersRound } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PageHeader } from "../../components/layout/page-header";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/empty-state";
import { Input } from "../../components/ui/input";
import { Select } from "../../components/ui/select";
import { Skeleton } from "../../components/ui/skeleton";
import { Table, TableWrap, Td, Th } from "../../components/ui/table";
import { useToast } from "../../components/ui/toast";
import { encodeExportQuery, downloadCsv } from "../../services/csv-service";
import { eventService } from "../../services/event-service";
import type { ApiRegistration, Pagination } from "../../types/api";
import type { EventRecord } from "../../types";

type RegistrationFilter = "all" | "registered" | "cancelled";
type RegistrationCounts = { registered: number; cancelled: number; present: number };
type DownloadOutcome = "saved" | "requested";

export function DashboardAttendeesPage() {
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const mutationLock = useRef(false);
  const requestId = useRef(0);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [eventId, setEventId] = useState("");
  const [registrations, setRegistrations] = useState<ApiRegistration[]>([]);
  const [filter, setFilter] = useState<RegistrationFilter>("registered");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [counts, setCounts] = useState<RegistrationCounts | null>(null);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [loadingRegistrations, setLoadingRegistrations] = useState(false);
  const [action, setAction] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [registrationsError, setRegistrationsError] = useState<string | null>(null);
  const [retryEvents, setRetryEvents] = useState(0);
  const [retryRegistrations, setRetryRegistrations] = useState(0);

  const loadEvents = useCallback(async () => {
    setLoadingEvents(true);
    setEventsError(null);
    try {
      const result = await eventService.listAllMine();
      setEvents(result.events);
      setEventId((current) => {
        if (current && result.events.some((event) => event.id === current)) return current;
        const requested = searchParams.get("event_id");
        return result.events.some((event) => event.id === requested) ? requested ?? "" : result.events[0]?.id ?? "";
      });
    } catch (cause) {
      setEventsError(cause instanceof Error ? cause.message : "We could not load your events.");
    } finally {
      setLoadingEvents(false);
    }
  }, [searchParams]);

  useEffect(() => { void loadEvents(); }, [loadEvents, retryEvents]);

  const loadRegistrations = useCallback(async (targetEventId: string, targetPage: number, propagateError = false) => {
    const request = ++requestId.current;
    setLoadingRegistrations(true);
    setRegistrationsError(null);
    setRegistrations([]);
    setPagination(null);
    setCounts(null);
    try {
      const result = await eventService.listRegistrations(targetEventId, {
        search: query.trim() || undefined,
        status: filter === "all" ? undefined : filter,
        page: targetPage,
        page_size: 20,
      });
      if (request !== requestId.current) return;
      setRegistrations(result.registrations);
      setPagination(result.pagination);
      setCounts({ registered: result.counts?.registered ?? 0, cancelled: result.counts?.cancelled ?? 0, present: result.counts?.present ?? 0 });
      if (result.pagination.total_pages > 0 && targetPage > result.pagination.total_pages) {
        setPage(result.pagination.total_pages);
      }
    } catch (cause) {
      if (request === requestId.current) setRegistrationsError(cause instanceof Error ? cause.message : "We could not load attendee records.");
      if (propagateError) throw cause;
    } finally {
      if (request === requestId.current) setLoadingRegistrations(false);
    }
  }, [filter, query]);

  useEffect(() => {
    if (!eventId) {
      requestId.current += 1;
      setRegistrations([]);
      setPagination(null);
      setCounts(null);
      setRegistrationsError(null);
      return;
    }
    const timer = window.setTimeout(() => { void loadRegistrations(eventId, page); }, 180);
    return () => window.clearTimeout(timer);
  }, [eventId, loadRegistrations, page, retryRegistrations]);

  const selectedEvent = events.find((event) => event.id === eventId);
  const mutationBusy = Boolean(action) || loadingRegistrations;
  const registeredCount = counts?.registered ?? 0;
  const presentCount = counts?.present ?? 0;
  const pageCount = pagination?.total_pages ?? 1;

  function changeFilter(value: RegistrationFilter) {
    setFilter(value);
    setPage(1);
  }

  async function refreshAfterMutation() {
    await loadRegistrations(eventId, page, true);
  }

  async function toggleAttendance(registration: ApiRegistration) {
    if (mutationLock.current || !eventId || registration.status !== "registered") return;
    const removing = Boolean(registration.attendance?.marked_present);
    if (removing && !window.confirm("Remove this attendance mark?")) return;
    mutationLock.current = true;
    setAction(registration.id);
    try {
      if (removing) await eventService.removeAttendance(eventId, registration.id);
      else await eventService.markAttendance(eventId, registration.id, true);
      await refreshAfterMutation();
      toast(removing ? "Attendance mark removed." : "Attendee marked present.");
    } catch (cause) {
      setRegistrationsError(cause instanceof Error ? cause.message : "Attendance could not be updated.");
      toast(cause instanceof Error ? cause.message : "Attendance could not be updated.", "error");
    } finally {
      mutationLock.current = false;
      setAction(null);
    }
  }

  async function cancelRegistration(registration: ApiRegistration) {
    if (mutationLock.current || !eventId || registration.status !== "registered") return;
    if (!window.confirm("Cancel this attendee registration?")) return;
    mutationLock.current = true;
    setAction(`cancel-${registration.id}`);
    try {
      await eventService.cancelRegistrationForOrganizer(eventId, registration.id);
      await refreshAfterMutation();
      toast("Registration cancelled.");
    } catch (cause) {
      setRegistrationsError(cause instanceof Error ? cause.message : "Organizer cancellation is not available for this registration.");
      toast(cause instanceof Error ? cause.message : "Organizer cancellation is not available for this registration.", "error");
    } finally {
      mutationLock.current = false;
      setAction(null);
    }
  }

  async function exportFile(kind: "registrations" | "attendance") {
    if (!eventId) return;
    setExporting(true);
    try {
      const path = `/exports/${kind}.csv${encodeExportQuery({ event_id: eventId, status: filter === "all" ? undefined : filter, search: query.trim() || undefined })}`;
      const outcome = (await downloadCsv(path, `${selectedEvent?.title ?? "event"}-${kind}.csv`)) as DownloadOutcome;
      toast(outcome === "saved" ? `${kind === "registrations" ? "Registration" : "Attendance"} export saved.` : "Download requested. Check your browser downloads.", outcome === "saved" ? "success" : "info");
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "The export could not be downloaded.", "error");
    } finally {
      setExporting(false);
    }
  }

  const controlsDisabled = mutationBusy || loadingEvents;
  return <div>
    <PageHeader eyebrow="Workspace / Attendees" title="Attendees" description="Review registrations, correct attendance, and export the records for each event." action={<div className="flex flex-wrap gap-2"><Button variant="outline" loading={exporting} disabled={!eventId || controlsDisabled} onClick={() => void exportFile("registrations")}><Download className="size-4" /> Registrations CSV</Button><Button variant="outline" loading={exporting} disabled={!eventId || controlsDisabled} onClick={() => void exportFile("attendance")}><Check className="size-4" /> Attendance CSV</Button></div>} />
    {eventsError && <ErrorNotice message={eventsError} retry={() => setRetryEvents((value) => value + 1)} />}
    {registrationsError && <ErrorNotice message={registrationsError} retry={() => setRetryRegistrations((value) => value + 1)} />}
    {loadingEvents ? <Skeleton className="h-40 rounded-xl" /> : events.length === 0 ? <Card><EmptyState title="No events yet" description="Create and publish an event to start collecting attendee registrations." icon={<UsersRound className="size-5" />} /></Card> : <>
      <Card className="mb-5 p-4"><div className="grid gap-4 md:grid-cols-[1fr_auto_auto]"><div><label htmlFor="attendee-event" className="mb-2 block text-xs font-semibold text-slate-500">Event</label><Select id="attendee-event" value={eventId} disabled={controlsDisabled} onChange={(event) => { setEventId(event.target.value); setPage(1); }}><option value="">Choose an event</option>{events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}</Select></div><Stat label="Registered" value={registeredCount} loading={!counts} /><Stat label="Present" value={presentCount} loading={!counts} /></div></Card>
      <Card><CardContent className="p-0"><div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800"><div><h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">{selectedEvent?.title ?? "Attendee records"}</h2><p className="mt-1 text-xs text-slate-500">{pagination?.total ?? 0} matching record{pagination?.total === 1 ? "" : "s"} · global event totals above</p></div><div className="flex flex-wrap gap-2"><div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input className="w-full pl-9 sm:w-56" disabled={controlsDisabled} value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search attendees" aria-label="Search attendees" /></div><Select className="w-auto" disabled={controlsDisabled} value={filter} onChange={(event) => changeFilter(event.target.value as RegistrationFilter)} aria-label="Filter registration status"><option value="registered">Registered</option><option value="cancelled">Cancelled</option><option value="all">All statuses</option></Select></div></div>
        {loadingRegistrations ? <div className="space-y-3 p-5"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div> : registrations.length === 0 ? <EmptyState title="No matching attendees" description="Try another search or status filter." icon={<UsersRound className="size-5" />} /> : <TableWrap><Table><thead><tr><Th>Attendee</Th><Th>Organization</Th><Th>Status</Th><Th>Attendance</Th><Th>Registered</Th><Th><span className="sr-only">Actions</span></Th></tr></thead><tbody>{registrations.map((registration) => <tr key={registration.id}><Td><div className="font-semibold text-slate-900 dark:text-white">{registration.attendee?.full_name || "Unnamed attendee"}</div><div className="text-xs text-slate-500">{registration.attendee?.email}</div><details className="mt-2 text-xs text-slate-500"><summary className="cursor-pointer font-semibold text-violet-700 dark:text-violet-300">Details</summary><dl className="mt-2 space-y-1"><div><dt className="inline font-semibold">Registration ID:</dt> <dd className="inline break-all">{registration.id}</dd></div><div><dt className="inline font-semibold">Registered:</dt> <dd className="inline">{formatTimestamp(registration.registered_at)}</dd></div><div><dt className="inline font-semibold">Updated:</dt> <dd className="inline">{formatTimestamp(registration.updated_at)}</dd></div><div><dt className="inline font-semibold">Attendance:</dt> <dd className="inline">{registration.attendance?.marked_present ? `Present${registration.attendance.marked_at ? ` · ${formatTimestamp(registration.attendance.marked_at)}` : ""}` : "Not present"}</dd></div></dl></details></Td><Td>{registration.attendee?.organization_name || "—"}</Td><Td><Badge tone={registration.status === "registered" ? "green" : "neutral"}>{registration.status}</Badge></Td><Td>{registration.status === "registered" ? <Button variant="outline" size="sm" disabled={controlsDisabled} loading={action === registration.id} onClick={() => void toggleAttendance(registration)}><Check className="size-3.5" /> {registration.attendance?.marked_present ? "Present · correct" : "Mark present"}</Button> : <span className="text-xs text-slate-400">—</span>}</Td><Td className="text-xs text-slate-500">{formatTimestamp(registration.registered_at)}</Td><Td>{registration.status === "registered" && <Button variant="ghost" size="sm" disabled={controlsDisabled} loading={action === `cancel-${registration.id}`} onClick={() => void cancelRegistration(registration)}>Cancel</Button>}</Td></tr>)}</tbody></Table></TableWrap>}
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 dark:border-slate-800"><p className="text-xs text-slate-500">Page {pagination?.page ?? page} of {pageCount}</p><div className="flex gap-2"><Button variant="outline" size="sm" disabled={controlsDisabled || page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}><ChevronLeft className="size-3.5" /> Previous</Button><Button variant="outline" size="sm" disabled={controlsDisabled || page >= pageCount} onClick={() => setPage((value) => value + 1)}>Next <ChevronRight className="size-3.5" /></Button></div></div>
      </CardContent></Card>
    </>}
  </div>;
}

function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function ErrorNotice({ message, retry }: { message: string; retry: () => void }) {
  return <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300"><span>{message}</span><Button variant="outline" size="sm" onClick={retry}>Retry</Button></div>;
}

function Stat({ label, value, loading }: { label: string; value: number; loading: boolean }) {
  return <div className="rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-900"><p className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">{label}</p><p className="mt-1 text-xl font-bold text-slate-950 dark:text-white">{loading ? "—" : value}</p></div>;
}
