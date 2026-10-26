import {
  ArrowRight,
  CalendarCheck2,
  Check,
  ChevronRight,
  ClipboardList,
  Layers3,
  ListFilter,
  ShieldCheck,
  Sparkles,
  UsersRound,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { PublicFooter } from "../../components/layout/public-footer";
import { PublicNav } from "../../components/layout/public-nav";
import { UpcomingEventsSection } from "../../components/events/upcoming-events-section";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";

export function LandingPage() {
  return (
    <div className="min-h-screen overflow-hidden bg-[var(--canvas)]">
      <PublicNav />
      <main id="main-content" tabIndex={-1} className="outline-none">
        <section className="relative border-b border-slate-200/70 dark:border-slate-800/80">
          <div className="absolute inset-0 -z-0 bg-[radial-gradient(circle_at_75%_20%,rgba(124,58,237,0.11),transparent_34%),radial-gradient(circle_at_10%_30%,rgba(59,130,246,0.06),transparent_28%)]" />
          <div className="container-shell relative z-10 grid gap-14 pb-20 pt-16 sm:pb-24 sm:pt-24 lg:grid-cols-[0.83fr_1.17fr] lg:items-center lg:gap-12 lg:pb-28 lg:pt-28">
            <div>
              <Badge tone="violet">
                <Sparkles className="size-3" aria-hidden="true" /> The event operating system
              </Badge>
              <h1 className="mt-6 max-w-[640px] font-display text-5xl font-extrabold leading-[1.02] tracking-[-0.075em] text-slate-950 dark:text-white sm:text-6xl lg:text-[4.8rem]">
                Great events don’t happen <span className="text-violet-600 dark:text-violet-300">by accident.</span>
              </h1>
              <p className="mt-6 max-w-lg text-base leading-7 text-slate-600 dark:text-slate-400 sm:text-lg">
                EVENTFLOW gives thoughtful organizers one calm place to shape the details, bring people together, and see what’s working.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to="/signup">
                  <Button size="lg" className="w-full sm:w-auto">
                    Start organizing <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                </Link>
                <Link to="/events">
                  <Button variant="outline" size="lg" className="w-full sm:w-auto">
                    Explore events <ChevronRight className="size-4" aria-hidden="true" />
                  </Button>
                </Link>
              </div>
              <p className="mt-5 text-xs leading-5 text-slate-400">Create, publish, and understand your events with live workspace data · No account required to explore</p>
            </div>
            <WorkspacePreview />
          </div>
        </section>

        <UpcomingEventsSection />

        <section id="features" className="container-shell py-20 sm:py-28">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-violet-600 dark:text-violet-300">One clear flow</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-[-0.055em] text-slate-950 dark:text-white sm:text-4xl">Less admin. More attention for the moment.</h2>
            <p className="mt-4 text-base leading-7 text-slate-500 dark:text-slate-400">Keep planning, publishing, and attendee follow-through connected without making your guests learn the backstage process.</p>
          </div>
          <div className="mt-10 grid overflow-hidden rounded-[1.25rem] border border-slate-200/80 bg-white shadow-[0_18px_50px_-34px_rgba(15,23,42,0.35)] dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-3">
            <FeatureCard number="01" icon={<ClipboardList className="size-5" aria-hidden="true" />} title="Shape the details" description="Capture the schedule, location, capacity, and price in one focused event workspace." />
            <FeatureCard number="02" icon={<Layers3 className="size-5" aria-hidden="true" />} title="Publish with confidence" description="Make the right event details public while keeping organizer actions in the protected workspace." />
            <FeatureCard number="03" icon={<UsersRound className="size-5" aria-hidden="true" />} title="Stay close to guests" description="See registrations and attendance in the same flow, so every follow-up starts with context." />
          </div>
        </section>

        <section className="border-y border-slate-200/70 bg-white dark:border-slate-800/80 dark:bg-slate-950">
          <div className="container-shell grid gap-10 py-16 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-violet-600 dark:text-violet-300">Made for the full journey</p>
              <h2 className="mt-3 max-w-lg font-display text-3xl font-bold tracking-[-0.055em] text-slate-950 dark:text-white sm:text-4xl">A public front door with an organized backstage.</h2>
              <p className="mt-4 max-w-lg text-base leading-7 text-slate-500 dark:text-slate-400">Guests get a focused discovery experience. Organizers get the tools and visibility needed to keep the details moving.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <JourneyCard icon={<ListFilter className="size-4" aria-hidden="true" />} title="Discover" description="Search public events by what fits." />
              <JourneyCard icon={<ShieldCheck className="size-4" aria-hidden="true" />} title="Trust" description="Keep private work behind sign-in." />
              <JourneyCard icon={<CalendarCheck2 className="size-4" aria-hidden="true" />} title="Follow through" description="Keep registration details close." />
            </div>
          </div>
        </section>

        <section className="container-shell py-20 sm:py-28">
          <div className="rounded-[1.5rem] border border-violet-200 bg-violet-50 px-6 py-10 dark:border-violet-900/50 dark:bg-violet-950/20 sm:px-10 sm:py-12 lg:flex lg:items-center lg:justify-between lg:gap-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-violet-700 dark:text-violet-300">Ready when you are</p>
              <h2 className="mt-3 max-w-2xl font-display text-3xl font-bold tracking-[-0.055em] text-slate-950 dark:text-white sm:text-4xl">Give the next event a calmer place to land.</h2>
              <p className="mt-4 max-w-xl text-base leading-7 text-slate-600 dark:text-slate-300">Start with the details you already have, then invite people into an experience that feels considered from the first click.</p>
            </div>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row lg:mt-0 lg:shrink-0">
              <Link to="/signup">
                <Button size="lg" className="w-full sm:w-auto">Create an event <ArrowRight className="size-4" aria-hidden="true" /></Button>
              </Link>
              <Link to="/events">
                <Button variant="outline" size="lg" className="w-full sm:w-auto">Browse public events</Button>
              </Link>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}

function WorkspacePreview() {
  return (
    <div className="relative mx-auto w-full max-w-[620px] lg:ml-auto" aria-label="EVENTFLOW workspace preview">
      <div className="absolute -inset-3 rounded-[1.7rem] bg-violet-500/10 blur-2xl" aria-hidden="true" />
      <div className="relative overflow-hidden rounded-[1.25rem] border border-slate-200 bg-white p-4 shadow-[0_32px_70px_-28px_rgba(15,23,42,0.35)] dark:border-slate-700 dark:bg-slate-900 sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Workspace preview</p>
            <h2 className="mt-2 font-display text-2xl font-bold text-slate-950 dark:text-white">A clearer view of the work</h2>
          </div>
          <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-[10px] font-semibold text-violet-700 dark:border-violet-900/60 dark:bg-violet-950/40 dark:text-violet-300">Built around your data</span>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-[0.72fr_1.28fr]">
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <p className="px-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Workspace</p>
            <div className="mt-3 space-y-1">
              {['Overview', 'Events', 'Attendees', 'Analytics'].map((item, index) => (
                <div key={item} className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold ${index === 0 ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`}>
                  <span className={`size-1.5 rounded-full ${index === 0 ? "bg-violet-500" : "bg-slate-300 dark:bg-slate-700"}`} aria-hidden="true" />
                  {item}
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-slate-100 p-4 dark:border-slate-800">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Upcoming events</p>
                <p className="mt-1 text-[11px] text-slate-400">The details you publish, in one place.</p>
              </div>
              <CalendarCheck2 className="size-5 text-violet-500" aria-hidden="true" />
            </div>
            <div className="mt-5 rounded-lg border border-dashed border-slate-200 px-4 py-5 dark:border-slate-700">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Start with your first event</p>
              <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">Once you publish, dates, registration, and attendance appear here from your live workspace.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">Plan</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">Publish</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">Learn</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function FeatureCard({ number, icon, title, description }: { number: string; icon: ReactNode; title: string; description: string }) {
  return (
    <div className="border-b border-slate-100 bg-white p-6 last:border-0 dark:border-slate-800 dark:bg-slate-900 sm:border-b-0 sm:border-r sm:last:border-0 sm:p-8">
      <div className="flex items-center justify-between">
        <span className="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300">{icon}</span>
        <span className="font-display text-xs font-bold text-slate-300 dark:text-slate-700">{number}</span>
      </div>
      <h3 className="mt-10 font-display text-xl font-bold tracking-[-0.03em] text-slate-950 dark:text-white">{title}</h3>
      <p className="mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400">{description}</p>
      <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400"><Check className="size-3.5" aria-hidden="true" /> Built into the flow</span>
    </div>
  );
}

function JourneyCard({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
      <span className="flex size-8 items-center justify-center rounded-lg bg-white text-violet-600 shadow-sm dark:bg-slate-950 dark:text-violet-300">{icon}</span>
      <h3 className="mt-4 text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
      <p className="mt-1.5 text-xs leading-5 text-slate-500 dark:text-slate-400">{description}</p>
    </div>
  );
}
