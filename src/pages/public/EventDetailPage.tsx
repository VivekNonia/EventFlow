import type { ReactNode } from "react";
import { ArrowLeft, CalendarDays, CheckCircle2, Clock3, Copy, MapPin, Share2, UsersRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../auth/auth-context";
import { EventCard } from "../../components/events/event-card";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/empty-state";
import { Skeleton } from "../../components/ui/skeleton";
import { useToast } from "../../components/ui/toast";
import { eventService, formatEventFee } from "../../services/event-service";
import type { ApiRegistration } from "../../types/api";
import type { EventRecord } from "../../types";
import { formatEventDate } from "../../lib/utils";

const eventStatusTone = { published: "green", draft: "orange", cancelled: "rose", completed: "neutral" } as const;
const eventStatusLabel = { published: "Published", draft: "Draft", cancelled: "Cancelled", completed: "Completed" } as const;

function getPublicAvailability(event: EventRecord): { label: string; tone: "neutral" | "green" | "orange" | "rose" } {
  if (event.status === "cancelled") return { label: "Cancelled", tone: "rose" };
  if (event.status === "completed") return { label: "Ended", tone: "neutral" };
  if (event.status !== "published") return { label: "Not published", tone: "orange" };
  if (event.isRegistrationOpen === false) return { label: "Registration closed", tone: "neutral" };
  if ((event.capacity > 0 || event.remainingCapacity !== undefined) && (event.remainingCapacity ?? event.capacity - event.registrations) <= 0) return { label: "Sold out", tone: "rose" };
  return { label: "Registration open", tone: "green" };
}

export function EventDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { status: authStatus } = useAuth();
  const { toast } = useToast();
  const isDashboard = location.pathname.startsWith("/dashboard");
  const mutationLock = useRef(false);
  const registrationRequest = useRef(0);
  const [event, setEvent] = useState<EventRecord | null>(null);
  const [relatedEvents, setRelatedEvents] = useState<EventRecord[]>([]);
  const [registration, setRegistration] = useState<ApiRegistration | null>(null);
  const [loading, setLoading] = useState(true);
  const [registrationLoading, setRegistrationLoading] = useState(false);
  const [registrationError, setRegistrationError] = useState<string | null>(null);
  const [action, setAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError(null);
    const request = isDashboard ? eventService.getManage(id) : eventService.getById(id);
    void request.then((nextEvent) => {
      if (!active) return;
      setEvent(nextEvent);
      if (!isDashboard) {
        void eventService.listPublic({ page_size: 4 })
          .then((result) => { if (active) setRelatedEvents(result.events.filter((candidate) => candidate.id !== nextEvent.id).slice(0, 3)); })
          .catch(() => undefined);
      }
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "We could not load this event.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, isDashboard]);

  useEffect(() => {
    if (!id || isDashboard || authStatus !== "authenticated") {
      registrationRequest.current += 1;
      setRegistration(null);
      setRegistrationError(null);
      setRegistrationLoading(false);
      return;
    }
    const request = ++registrationRequest.current;
    setRegistrationLoading(true);
    setRegistrationError(null);
    void eventService.getMyRegistration(id)
      .then((next) => { if (request === registrationRequest.current) setRegistration(next); })
      .catch((cause: unknown) => { if (request === registrationRequest.current) setRegistrationError(cause instanceof Error ? cause.message : "We could not load your registration."); })
      .finally(() => { if (request === registrationRequest.current) setRegistrationLoading(false); });
    return () => { registrationRequest.current += 1; };
  }, [authStatus, id, isDashboard]);

  useEffect(() => {
    if (!id || isDashboard || authStatus === "authenticated") return;
    try {
      sessionStorage.setItem("eventflow-auth-return", JSON.stringify({ path: `${location.pathname}${location.search}`, savedAt: Date.now() }));
    } catch {
      // A blocked session store must not prevent event discovery or registration.
    }
  }, [authStatus, id, isDashboard, location.pathname, location.search]);

  async function reloadPublicData() {
    if (!id) return;
    const [nextEvent, nextRegistration] = await Promise.all([
      eventService.getById(id),
      authStatus === "authenticated" ? eventService.getMyRegistration(id) : Promise.resolve(null),
    ]);
    setEvent(nextEvent);
    setRegistration(nextRegistration);
    setRegistrationError(null);
  }

  async function handleRegistration() {
    if (mutationLock.current || !id || !event || registrationLoading || registrationError) return;
    const registered = registration?.status === "registered";
    if (registered && !window.confirm("Cancel your registration for this event?")) return;
    const canRegister = event.isRegistrationOpen !== false && (event.remainingCapacity === undefined || event.remainingCapacity > 0);
    if (!registered && !canRegister) return;
    mutationLock.current = true;
    setAction("registration");
    try {
      if (registered) await eventService.cancelRegistration(id);
      else await eventService.register(id);
      await reloadPublicData();
      toast(registered ? "Your registration was cancelled." : "You are registered for this event.");
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "Registration could not be updated.", "error");
    } finally {
      mutationLock.current = false;
      setAction(null);
    }
  }

  async function runManagementAction(name: "publish" | "unpublish" | "cancel", work: () => Promise<EventRecord>, message: string) {
    if (mutationLock.current || !id) return;
    mutationLock.current = true;
    setAction(name);
    try {
      setEvent(await work());
      toast(message);
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "The event could not be updated.", "error");
    } finally {
      mutationLock.current = false;
      setAction(null);
    }
  }

  async function deleteDraft() {
    if (mutationLock.current || !id || !window.confirm("Delete this empty draft?")) return;
    mutationLock.current = true;
    setAction("delete");
    try {
      await eventService.remove(id);
      toast("Draft deleted.");
      navigate("/dashboard/events");
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "The draft could not be deleted.", "error");
    } finally {
      mutationLock.current = false;
      setAction(null);
    }
  }

  async function shareEvent() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast("Event link copied.");
    } catch {
      toast("Copy the event URL from your browser to share it.", "info");
    }
  }

  if (loading) return <div className="space-y-6"><Skeleton className="h-5 w-32" /><div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]"><div><Skeleton className="h-64 w-full rounded-[1.25rem]" /><Skeleton className="mt-5 h-56 w-full rounded-xl" /></div><Skeleton className="h-80 w-full rounded-xl" /></div></div>;
  if (!event || error) return <EmptyState title="Event not found" description={error ?? "This event may have moved or is not available."} action={<Link to={isDashboard ? "/dashboard/events" : "/events"}><Button variant="outline">Back to events</Button></Link>} />;

  const isRegistered = registration?.status === "registered";
  const canRegister = event.status === "published" && event.isRegistrationOpen !== false && (event.remainingCapacity === undefined ? event.capacity <= 0 || event.registrations < event.capacity : event.remainingCapacity > 0);
  const availability = getPublicAvailability(event);
  const remainingCapacity = event.remainingCapacity ?? (event.capacity > 0 ? Math.max(0, event.capacity - event.registrations) : undefined);
  const basePath = isDashboard ? "/dashboard/events" : "/events";
  const managementDisabled = Boolean(action);
  const protectedMeetingUrl = isDashboard ? event.meetingUrl : isRegistered ? registration?.meeting_url : null;
  const colorClass = event.color === "violet" ? "bg-[radial-gradient(circle_at_75%_25%,#c4b5fd,transparent_23%),linear-gradient(135deg,#2e1065,#6d28d9)]" : event.color === "blue" ? "bg-[radial-gradient(circle_at_25%_30%,#93c5fd,transparent_23%),linear-gradient(135deg,#172554,#2563eb)]" : event.color === "orange" ? "bg-[radial-gradient(circle_at_75%_30%,#fdba74,transparent_23%),linear-gradient(135deg,#431407,#ea580c)]" : "bg-[radial-gradient(circle_at_75%_25%,#86efac,transparent_23%),linear-gradient(135deg,#064e3b,#059669)]";

  return <div className="space-y-8">
     {!isDashboard && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-900 dark:border-violet-900/50 dark:bg-violet-950/30 dark:text-violet-200"><div className="flex flex-wrap items-center gap-2"><Badge tone={eventStatusTone[event.status]}>{eventStatusLabel[event.status]}</Badge><span className="font-bold">{formatEventFee(event.registrationFeeMinor, event.currency)}</span><span className="text-violet-700 dark:text-violet-300">· {availability.label}</span></div><span className="text-xs font-normal text-violet-700 dark:text-violet-300">Checkout is not available; registration does not charge a payment.</span></div>}
    <div className="flex flex-wrap items-center justify-between gap-3"><Link to={basePath} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-violet-700 dark:text-slate-400 dark:hover:text-violet-300"><ArrowLeft className="size-4" /> Back to events</Link>{isDashboard && <div className="flex flex-wrap gap-2"><Link to={`/dashboard/events/${event.id}/edit`}><Button variant="outline" size="sm" disabled={managementDisabled}>Edit event</Button></Link>{event.status === "draft" && <Button size="sm" disabled={managementDisabled} loading={action === "publish"} onClick={() => void runManagementAction("publish", () => eventService.publish(event.id), "Event published.")}>Publish</Button>}{event.status === "published" && <><Button variant="outline" size="sm" disabled={managementDisabled} loading={action === "unpublish"} onClick={() => { if (window.confirm("Move this event back to draft?")) void runManagementAction("unpublish", () => eventService.unpublish(event.id), "Event moved to draft."); }}>Move to draft</Button><Button variant="danger" size="sm" disabled={managementDisabled} loading={action === "cancel"} onClick={() => { if (window.confirm("Cancel this event?")) void runManagementAction("cancel", () => eventService.cancel(event.id), "Event cancelled."); }}>Cancel event</Button></>}{event.status === "draft" && <Button variant="danger" size="sm" disabled={managementDisabled} loading={action === "delete"} onClick={() => void deleteDraft()}>Delete</Button>}</div>}</div>
     <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]"><div><div className={`flex h-52 items-end rounded-[1.25rem] p-6 sm:h-64 ${colorClass}`}><div><div className="flex flex-wrap items-center gap-2"><Badge tone="neutral" className="border-white/20 bg-white/15 text-white">{event.category}</Badge><Badge tone="neutral" className="border-white/20 bg-white/15 text-white">{availability.label}</Badge></div><h1 className="mt-3 max-w-2xl font-display text-3xl font-extrabold tracking-[-0.06em] text-white sm:text-4xl">{event.title}</h1></div></div><Card className="mt-5"><CardContent className="p-6"><p className="whitespace-pre-line text-sm leading-7 text-slate-600 dark:text-slate-300">{event.description || "More event details will be shared soon."}</p><div className="mt-6 grid gap-5 border-t border-slate-100 pt-5 sm:grid-cols-2 dark:border-slate-800"><EventMeta icon={<CalendarDays className="size-4" />} label="Date" value={`${formatEventDate(event.date)} · ${event.time}`} /><EventMeta icon={<MapPin className="size-4" />} label="Location" value={event.location} /><EventMeta icon={<Clock3 className="size-4" />} label="Timezone" value={event.timezone ?? "UTC"} /><EventMeta icon={<UsersRound className="size-4" />} label="Capacity" value={event.capacity > 0 ? `${event.registrations} registered · ${remainingCapacity} ${remainingCapacity === 1 ? "spot" : "spots"} left` : `${event.registrations} registered · Capacity to be announced`} /></div></CardContent></Card></div>
      <div className="space-y-5">{isDashboard ? <Card><CardHeader><CardTitle>Attendee management</CardTitle></CardHeader><CardContent><p className="text-sm leading-6 text-slate-500">Review registrations, correct attendance, and export attendee records from the management view.</p><Link to={`/dashboard/attendees?event_id=${encodeURIComponent(event.id)}`} className="mt-5 block"><Button className="w-full">Manage attendees</Button></Link>{protectedMeetingUrl && <a href={protectedMeetingUrl} target="_blank" rel="noreferrer" className="mt-3 block rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-800 hover:bg-violet-100 dark:border-violet-900/50 dark:bg-violet-950/30 dark:text-violet-200">Open meeting link</a>}</CardContent></Card> : <Card><CardHeader><CardTitle>Registration</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold text-slate-950 dark:text-white">{formatEventFee(event.registrationFeeMinor, event.currency)}</p><p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">Checkout is not available yet, so no payment is collected.</p>{registrationError && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{registrationError}</p>}{authStatus === "authenticated" ? <Button className="mt-5 w-full" loading={action === "registration" || registrationLoading} disabled={managementDisabled || registrationLoading || Boolean(registrationError) || (!isRegistered && !canRegister)} onClick={() => void handleRegistration()}>{isRegistered ? "Cancel registration" : registrationLoading ? "Checking registration…" : canRegister ? "Register now" : event.isRegistrationOpen === false ? "Registration closed" : "Event full"}</Button> : <Link to="/login" className="mt-5 block"><Button className="w-full">Sign in to register</Button></Link>}{isRegistered && <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="size-4" /> You are registered for this event.</p>}{protectedMeetingUrl && isRegistered && <a href={protectedMeetingUrl} target="_blank" rel="noreferrer" className="mt-4 block rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-800 hover:bg-violet-100 dark:border-violet-900/50 dark:bg-violet-950/30 dark:text-violet-200">Open meeting link</a>}</CardContent></Card>}<Button variant="outline" className="w-full" onClick={() => void shareEvent()}><Share2 className="size-4" /> Share event <Copy className="ml-auto size-3.5 text-slate-400" /></Button></div>
    </div>
    {!isDashboard && relatedEvents.length > 0 && <section><h2 className="mb-4 font-display text-xl font-bold text-slate-950 dark:text-white">More events</h2><div className="grid gap-5 md:grid-cols-3">{relatedEvents.map((related) => <EventCard key={related.id} event={related} compact />)}</div></section>}
  </div>;
}

function EventMeta({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return <div className="flex gap-2.5"><span className="mt-0.5 text-slate-400">{icon}</span><div><p className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">{label}</p><p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">{value}</p></div></div>;
}
