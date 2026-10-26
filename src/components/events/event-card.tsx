import { ArrowUpRight, CalendarDays, MapPin, Users } from "lucide-react";
import { Link } from "react-router-dom";
import type { EventRecord } from "../../types";
import { formatEventDate } from "../../lib/utils";
import { formatEventFee } from "../../services/event-service";
import { Badge } from "../ui/badge";
import { Card } from "../ui/card";
import { Progress } from "../ui/progress";

const statusTone = { published: "green", draft: "orange", cancelled: "rose", completed: "neutral" } as const;
const statusLabel = { published: "Published", draft: "Draft", cancelled: "Cancelled", completed: "Completed" } as const;

export function EventCard({ event, compact = false, basePath = "/events" }: { event: EventRecord; compact?: boolean; basePath?: string }) {
  const percentage = event.capacity > 0 ? Math.round((event.registrations / event.capacity) * 100) : 0;
  const remainingCapacity = event.remainingCapacity ?? Math.max(0, event.capacity - event.registrations);
  const availability = getAvailability(event, remainingCapacity);
  const description = event.shortDescription || event.description;
  const fee = formatEventFee(event.registrationFeeMinor, event.currency);
  const titleId = `event-card-title-${event.id}`;

  return (
    <Card className="group overflow-hidden transition hover:-translate-y-0.5 hover:shadow-[0_18px_44px_-26px_rgba(15,23,42,0.35)]" role="article" aria-labelledby={titleId}>
      <div className={`h-1.5 ${event.color === "violet" ? "bg-violet-500" : event.color === "blue" ? "bg-blue-500" : event.color === "orange" ? "bg-orange-500" : "bg-emerald-500"}`} aria-hidden="true" />
      <div className="flex min-h-full flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Badge tone={statusTone[event.status]}>{statusLabel[event.status]}</Badge>
              <span className="max-w-full truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">{event.category}</span>
            </div>
            <Link id={titleId} to={`${basePath}/${event.id}`} className="block font-display text-lg font-bold leading-snug tracking-[-0.025em] text-slate-950 transition hover:text-violet-700 dark:text-white dark:hover:text-violet-300">{event.title}</Link>
          </div>
          <Link to={`${basePath}/${event.id}`} className="flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/15 dark:hover:bg-slate-800 dark:hover:text-white" aria-label={`View event: ${event.title}`}>
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {!compact && description && <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{description}</p>}

        <div className="mt-5 grid gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="flex items-start gap-2"><CalendarDays className="mt-0.5 size-3.5 shrink-0 text-slate-400" aria-hidden="true" /><span>{formatEventDate(event.date)} <span aria-hidden="true">·</span> {event.time}</span></span>
          <span className="flex items-start gap-2"><MapPin className="mt-0.5 size-3.5 shrink-0 text-slate-400" aria-hidden="true" /><span>{event.location}</span></span>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">Price</p>
            <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{fee}</p>
          </div>
          <Badge tone={availability.tone}>{availability.label}</Badge>
        </div>

        {!compact && <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
          {event.capacity > 0 ? <>
            <div className="mb-2 flex items-center justify-between gap-3 text-xs">
              <span className="flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-400"><Users className="size-3.5" aria-hidden="true" /> {event.registrations} of {event.capacity} registered</span>
              <span className="font-semibold text-slate-700 dark:text-slate-200">{remainingCapacity} {remainingCapacity === 1 ? "spot" : "spots"} left</span>
            </div>
            <Progress value={percentage} className="h-1.5" />
          </> : <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"><Users className="size-3.5" aria-hidden="true" /> {event.registrations} registered · Capacity to be announced</p>}
        </div>}
      </div>
    </Card>
  );
}

function getAvailability(event: EventRecord, remainingCapacity: number): { label: string; tone: "neutral" | "green" | "orange" | "rose" } {
  if (event.status === "cancelled") return { label: "Cancelled", tone: "rose" };
  if (event.status === "completed") return { label: "Ended", tone: "neutral" };
  if (event.status === "draft") return { label: "Not published", tone: "orange" };
  if (event.isRegistrationOpen === false) return { label: "Registration closed", tone: "neutral" };
  if ((event.capacity > 0 || event.remainingCapacity !== undefined) && remainingCapacity <= 0) return { label: "Sold out", tone: "rose" };
  return { label: "Registration open", tone: "green" };
}
