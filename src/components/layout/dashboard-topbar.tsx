import { ChevronDown, LogOut, Menu, Settings } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/auth-context";
import { getDisplayName, getInitials, getProfileEmail } from "../../lib/auth-profile";
import { Button } from "../ui/button";
import { useToast } from "../ui/toast";
import { ThemeToggle } from "./theme-toggle";

const pageNames: Record<string, string> = { "/dashboard": "Overview", "/dashboard/events": "Events", "/dashboard/attendees": "Attendees", "/dashboard/calendar": "Calendar", "/dashboard/analytics": "Analytics", "/dashboard/activity": "Activity", "/dashboard/settings": "Settings" };

export function DashboardTopbar({ onMenu }: { onMenu: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();
  const { toast } = useToast();
  const [profileOpen, setProfileOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const displayName = getDisplayName(user, profile);
  const title = pageNames[location.pathname] ?? (location.pathname.includes("/edit") ? "Edit event" : location.pathname.includes("/new") ? "New event" : "Event details");

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) setProfileOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setProfileOpen(false);
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      await signOut();
      navigate("/login", { replace: true });
    } catch (error) {
      toast(error instanceof Error ? error.message : "We could not sign you out.", "error");
    } finally {
      setIsSigningOut(false);
      setProfileOpen(false);
    }
  }

  return <header className="sticky top-0 z-20 flex min-h-[4.5rem] items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/90 sm:px-6 lg:px-8"><div className="flex min-w-0 items-center gap-3"><button type="button" onClick={onMenu} className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300 lg:hidden" aria-label="Open navigation"><Menu className="size-5" aria-hidden="true" /></button><div className="min-w-0"><div className="hidden items-center gap-2 text-xs text-slate-400 sm:flex"><Link to="/dashboard" className="hover:text-slate-700 dark:hover:text-slate-200">Workspace</Link><span aria-hidden="true">/</span></div><h2 className="truncate font-display text-lg font-bold tracking-[-0.03em] text-slate-950 dark:text-white">{title}</h2></div></div><div className="flex items-center gap-2"><span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300 sm:inline-flex">Live workspace</span><ThemeToggle compact /><div className="relative" ref={profileMenuRef}><button type="button" onClick={() => setProfileOpen((value) => !value)} className="flex min-h-11 items-center gap-2 rounded-xl border border-transparent px-1.5 transition hover:border-slate-200 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--focus)] dark:hover:border-slate-700 dark:hover:bg-slate-900" aria-expanded={profileOpen} aria-haspopup="menu" aria-label={`Open account menu for ${displayName}`}><span className="flex size-9 items-center justify-center rounded-xl bg-violet-100 text-xs font-bold text-violet-700 dark:bg-violet-950/50 dark:text-violet-200">{getInitials(displayName)}</span><span className="hidden max-w-32 text-left sm:block"><span className="block truncate text-xs font-bold text-slate-800 dark:text-slate-100">{displayName}</span><span className="block truncate text-[11px] text-slate-400">{getProfileEmail(user)}</span></span><ChevronDown className="hidden size-4 text-slate-400 sm:block" aria-hidden="true" /></button>{profileOpen && <div className="absolute right-0 top-[calc(100%+0.5rem)] z-30 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900" role="menu"><div className="border-b border-slate-100 px-3 pb-3 pt-2 dark:border-slate-800"><p className="truncate text-sm font-bold text-slate-900 dark:text-white">{displayName}</p><p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{getProfileEmail(user)}</p></div><Link to="/dashboard/settings" onClick={() => setProfileOpen(false)} className="mt-2 flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800" role="menuitem"><Settings className="size-4 text-slate-400" aria-hidden="true" /> Account settings</Link><button type="button" onClick={() => void handleSignOut()} disabled={isSigningOut} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 dark:text-rose-300 dark:hover:bg-rose-950/30" role="menuitem"><LogOut className="size-4" aria-hidden="true" />{isSigningOut ? "Signing out…" : "Sign out"}</button></div>}</div></div></header>;
}
