import { CalendarDays, Filter, RefreshCw, Search, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { PublicFooter } from "../../components/layout/public-footer";
import { PublicNav } from "../../components/layout/public-nav";
import { EventCard } from "../../components/events/event-card";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/empty-state";
import { Input } from "../../components/ui/input";
import { Skeleton } from "../../components/ui/skeleton";
import { eventService } from "../../services/event-service";
import type { EventRecord } from "../../types";

const categories = ["All events", "Conference", "Networking", "Workshop", "Talk"];
const priceFilters = [{ value: "all", label: "All prices" }, { value: "free", label: "Free" }, { value: "paid", label: "Paid" }] as const;

export function EventsPage() {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All events");
  const [price, setPrice] = useState<(typeof priceFilters)[number]["value"]>("all");
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const timer = window.setTimeout(() => {
      void eventService.listPublic({
        search: query.trim() || undefined,
        category: category === "All events" ? undefined : category,
        free_paid: price === "all" ? undefined : price,
        page_size: 100,
      }).then((result) => {
        if (active) setEvents(result.events);
      }).catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "We could not load events. Please try again.");
      }).finally(() => {
        if (active) setLoading(false);
      });
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [category, price, query, retry]);

  const hasActiveFilters = Boolean(query.trim()) || category !== "All events" || price !== "all";

  function clearFilters() {
    setQuery("");
    setCategory("All events");
    setPrice("all");
  }

  return (
    <div className="min-h-screen bg-[var(--canvas)]">
      <PublicNav />
      <main id="main-content" tabIndex={-1} className="outline-none">
        <section className="border-b border-slate-200/70 bg-white py-14 dark:border-slate-800/80 dark:bg-slate-950 sm:py-20">
          <div className="container-shell">
            <Badge tone="violet"><CalendarDays className="size-3" aria-hidden="true" /> Discover events</Badge>
            <h1 className="mt-5 max-w-2xl font-display text-4xl font-extrabold tracking-[-0.07em] text-slate-950 dark:text-white sm:text-5xl">Events worth making room for.</h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-500 dark:text-slate-400">Find upcoming public events created by organizers in the EVENTFLOW workspace.</p>
          </div>
        </section>

        <section className="container-shell py-8 sm:py-14" aria-labelledby="event-directory-heading">
          <div className="flex flex-col gap-5 rounded-[1.25rem] border border-slate-200/80 bg-white p-4 shadow-[0_12px_40px_-32px_rgba(15,23,42,0.35)] dark:border-slate-800 dark:bg-slate-900 sm:p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Filter className="size-4 text-violet-600 dark:text-violet-300" aria-hidden="true" />
                  <h2 id="event-directory-heading" className="font-display text-lg font-bold tracking-[-0.03em] text-slate-950 dark:text-white">Find your next event</h2>
                </div>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Search by title, then narrow the directory by category or price.</p>
              </div>
              <div className="relative w-full lg:max-w-sm">
                <label htmlFor={searchId} className="sr-only">Search public events</label>
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <Input id={searchId} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search public events" className="pl-9 pr-10" aria-describedby={`${searchId}-hint`} />
                {query && <button type="button" onClick={() => setQuery("")} className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/15 dark:hover:bg-slate-800 dark:hover:text-slate-200" aria-label="Clear event search"><X className="size-4" aria-hidden="true" /></button>}
                <span id={`${searchId}-hint`} className="sr-only">Results update as you type.</span>
              </div>
            </div>

            <div className="space-y-4 border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <fieldset className="min-w-0">
                  <legend className="sr-only">Filter events by category</legend>
                  <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Event categories">
                    {categories.map((item) => (
                      <button type="button" key={item} onClick={() => setCategory(item)} aria-pressed={category === item} className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/15 ${category === item ? "bg-slate-950 text-white dark:bg-white dark:text-slate-950" : "bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-950 dark:bg-slate-800/80 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"}`}>{item}</button>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="flex shrink-0 items-center gap-2">
                  <legend className="sr-only">Filter events by price</legend>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Price</span>
                  <div className="flex items-center gap-1 rounded-full bg-slate-50 p-1 dark:bg-slate-800/80" role="group" aria-label="Event prices">
                    {priceFilters.map((item) => (
                      <button type="button" key={item.value} onClick={() => setPrice(item.value)} aria-pressed={price === item.value} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/15 ${price === item.value ? "bg-white text-violet-800 shadow-sm dark:bg-slate-950 dark:text-violet-200" : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"}`}>{item.label}</button>
                    ))}
                  </div>
                </fieldset>
              </div>

              <div className="flex min-h-5 flex-wrap items-center justify-between gap-3" aria-live="polite">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{loading ? "Updating event directory…" : `${events.length} ${events.length === 1 ? "event" : "events"} found`}</p>
                {hasActiveFilters && <button type="button" onClick={clearFilters} className="text-xs font-semibold text-violet-700 underline decoration-violet-300 underline-offset-4 transition hover:text-violet-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/15 dark:text-violet-300 dark:hover:text-violet-200">Clear filters</button>}
              </div>
            </div>
          </div>

          <div className="mt-8" aria-busy={loading}>
            {error ? (
              <Card className="border-rose-200 bg-rose-50/70 p-6 dark:border-rose-900/60 dark:bg-rose-950/20" role="alert">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-display text-lg font-bold text-rose-950 dark:text-rose-100">The event directory is unavailable</h2>
                    <p className="mt-1 text-sm leading-6 text-rose-800 dark:text-rose-200">{error}</p>
                  </div>
                  <Button variant="outline" onClick={() => setRetry((value) => value + 1)}><RefreshCw className="size-4" aria-hidden="true" /> Try again</Button>
                </div>
              </Card>
            ) : loading && events.length === 0 ? (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading events">
                {Array.from({ length: 6 }, (_, index) => <EventCardSkeleton key={index} />)}
              </div>
            ) : events.length === 0 ? (
              <Card>
                <EmptyState
                  icon={<CalendarDays className="size-5" aria-hidden="true" />}
                  title={hasActiveFilters ? "No events match those filters" : "No public events yet"}
                  description={hasActiveFilters ? "Try a different search or remove a filter to see more of the public directory." : "Published events will appear here when organizers open them to the public."}
                  action={hasActiveFilters ? <Button variant="outline" onClick={clearFilters}>Clear filters</Button> : undefined}
                />
              </Card>
            ) : (
              <div className={`grid gap-5 sm:grid-cols-2 xl:grid-cols-3 ${loading ? "opacity-60 transition-opacity" : ""}`}>
                {events.map((event) => <EventCard key={event.id} event={event} />)}
              </div>
            )}
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}

function EventCardSkeleton() {
  return (
    <Card className="overflow-hidden">
      <Skeleton className="h-1.5 rounded-none" />
      <div className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-3"><Skeleton className="h-5 w-24" /><Skeleton className="size-8 rounded-lg" /></div>
        <Skeleton className="h-6 w-4/5" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-4 w-1/3" /></div>
      </div>
    </Card>
  );
}
