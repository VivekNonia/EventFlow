import { CalendarDays, RefreshCw, Search } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import { EventCard } from "./event-card";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { EmptyState } from "../ui/empty-state";
import { Input } from "../ui/input";
import { Skeleton } from "../ui/skeleton";
import { eventService } from "../../services/event-service";
import type { EventRecord } from "../../types";

const categories = ["All events", "Conference", "Networking", "Workshop", "Talk"];
const prices = [
  { value: "all", label: "All prices" },
  { value: "free", label: "Free" },
  { value: "paid", label: "Paid" },
] as const;

export function UpcomingEventsSection() {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All events");
  const [price, setPrice] = useState<(typeof prices)[number]["value"]>("all");
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError(null);
      void eventService.listPublic({
        search: query.trim() || undefined,
        category: category === "All events" ? undefined : category,
        free_paid: price === "all" ? undefined : price,
        page_size: 6,
      }).then((result) => {
        if (active) setEvents(result.events);
      }).catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "We could not load upcoming events.");
      }).finally(() => {
        if (active) setLoading(false);
      });
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [category, price, query, retry]);

  const hasFilters = Boolean(query.trim()) || category !== "All events" || price !== "all";

  function clearFilters() {
    setQuery("");
    setCategory("All events");
    setPrice("all");
  }

  return (
    <section className="border-y border-slate-200/70 bg-white dark:border-slate-800/80 dark:bg-slate-950" aria-labelledby="upcoming-events-heading">
      <div className="container-shell py-20 sm:py-24">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <Badge tone="violet"><CalendarDays className="size-3" aria-hidden="true" /> Live public directory</Badge>
            <h2 id="upcoming-events-heading" className="mt-4 font-display text-3xl font-bold tracking-[-0.055em] text-slate-950 dark:text-white sm:text-4xl">Find an event worth showing up for.</h2>
            <p className="mt-4 text-base leading-7 text-slate-500 dark:text-slate-400">Browse published events from the live EVENTFLOW directory. Search by what you want to attend, then open the details to register.</p>
          </div>
          <Link to="/events" className="shrink-0"><Button variant="outline">View full directory <span aria-hidden="true">↗</span></Button></Link>
        </div>

        <div className="mt-8 rounded-[1.25rem] border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-sm">
              <label htmlFor={searchId} className="sr-only">Search upcoming events</label>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <Input id={searchId} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search upcoming events" className="bg-white pl-9 dark:bg-slate-950" aria-describedby={`${searchId}-hint`} />
              <span id={`${searchId}-hint`} className="sr-only">Results update as you type.</span>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Event categories">
                {categories.map((item) => <button type="button" key={item} onClick={() => setCategory(item)} aria-pressed={category === item} className={`shrink-0 rounded-full px-3 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/15 ${category === item ? "bg-slate-950 text-white dark:bg-white dark:text-slate-950" : "bg-white text-slate-600 hover:bg-violet-50 hover:text-violet-800 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"}`}>{item}</button>)}
              </div>
              <div className="flex items-center gap-1 rounded-full bg-white p-1 dark:bg-slate-800" role="group" aria-label="Event prices">
                {prices.map((item) => <button type="button" key={item.value} onClick={() => setPrice(item.value)} aria-pressed={price === item.value} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/15 ${price === item.value ? "bg-violet-100 text-violet-800 shadow-sm dark:bg-violet-950/60 dark:text-violet-200" : "text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"}`}>{item.label}</button>)}
              </div>
            </div>
          </div>
          <div className="mt-4 flex min-h-5 flex-wrap items-center justify-between gap-3 text-xs" aria-live="polite">
            <span className="font-semibold text-slate-600 dark:text-slate-400">{loading ? "Updating live events…" : `${events.length} upcoming ${events.length === 1 ? "event" : "events"}`}</span>
            {hasFilters && <button type="button" onClick={clearFilters} className="font-semibold text-violet-700 underline decoration-violet-300 underline-offset-4 hover:text-violet-900 dark:text-violet-300 dark:hover:text-violet-200">Clear filters</button>}
          </div>
        </div>

        <div className="mt-8" aria-busy={loading}>
          {error ? (
            <Card className="border-rose-200 bg-rose-50/70 p-6 dark:border-rose-900/60 dark:bg-rose-950/20" role="alert">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div><h3 className="font-display text-lg font-bold text-rose-950 dark:text-rose-100">Live events are unavailable</h3><p className="mt-1 text-sm leading-6 text-rose-800 dark:text-rose-200">{error}</p></div>
                <Button variant="outline" onClick={() => setRetry((value) => value + 1)}><RefreshCw className="size-4" aria-hidden="true" /> Try again</Button>
              </div>
            </Card>
          ) : loading && events.length === 0 ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-label="Loading upcoming events">{Array.from({ length: 3 }, (_, index) => <Card key={index} className="overflow-hidden"><Skeleton className="h-1.5 rounded-none" /><div className="space-y-4 p-5"><Skeleton className="h-5 w-24" /><Skeleton className="h-6 w-4/5" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-1/2" /></div></Card>)}</div>
          ) : events.length === 0 ? (
            <Card><EmptyState icon={<CalendarDays className="size-5" aria-hidden="true" />} title={hasFilters ? "No events match those filters" : "No public events yet"} description={hasFilters ? "Try another search or clear a filter to see more published events." : "Published events will appear here when organizers open them to the public."} action={hasFilters ? <Button variant="outline" onClick={clearFilters}>Clear filters</Button> : <Link to="/events"><Button variant="outline">Open event directory</Button></Link>} /></Card>
          ) : (
            <div className={`grid gap-5 md:grid-cols-2 xl:grid-cols-3 ${loading ? "opacity-60 transition-opacity" : ""}`}>{events.map((event) => <EventCard key={event.id} event={event} />)}</div>
          )}
        </div>
      </div>
    </section>
  );
}
