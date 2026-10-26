import { ChevronLeft, ChevronRight, LoaderCircle, LogOut, X } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/auth-context";
import { dashboardNavigation } from "../../lib/navigation";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { useToast } from "../ui/toast";
import { BrandMark } from "./brand-mark";

type SidebarProps = { collapsed: boolean; onToggle: () => void; mobileOpen: boolean; onMobileClose: () => void };

export function Sidebar({ collapsed, onToggle, mobileOpen, onMobileClose }: SidebarProps) {
  const { signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onMobileClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen, onMobileClose]);

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      await signOut();
      onMobileClose();
      navigate("/login", { replace: true });
    } catch (error) {
      toast(error instanceof Error ? error.message : "We could not sign you out.", "error");
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <>
      {mobileOpen && <button className="fixed inset-0 z-30 bg-slate-950/35 lg:hidden" onClick={onMobileClose} aria-label="Close navigation" />}
      <aside className={cn("fixed inset-y-0 left-0 z-40 flex w-[254px] flex-col border-r border-slate-200 bg-white transition-transform duration-200 motion-reduce:transition-none dark:border-slate-800 dark:bg-slate-950 lg:translate-x-0", collapsed && "lg:w-[78px]", mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0")}>
        <div className={cn("flex h-[4.5rem] items-center border-b border-slate-200 px-5 dark:border-slate-800", collapsed && "lg:justify-center lg:px-0")}>
          <BrandMark variant={collapsed ? "icon" : "footer"} size={collapsed ? "md" : "lg"} />
          <button type="button" onClick={onMobileClose} className="ml-auto flex size-11 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden" aria-label="Close sidebar"><X className="size-5" aria-hidden="true" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-6">
          {!collapsed && <div className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Workspace</div>}
          <nav className="space-y-1" aria-label="Organizer navigation">
            {dashboardNavigation.map(({ label, href, icon: Icon }) => <NavLink key={href} to={href} end={href === "/dashboard"} onClick={onMobileClose} className={({ isActive }) => cn("group flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition motion-reduce:transition-none", isActive ? "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300" : "text-slate-500 hover:bg-slate-50 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white", collapsed && "lg:justify-center lg:px-0")} title={collapsed ? label : undefined}>{({ isActive }) => <><Icon className="size-[18px] shrink-0" strokeWidth={1.8} aria-hidden="true" /><span className={cn(collapsed && "lg:hidden")}>{label}</span>{isActive && <span className="sr-only">Current page</span>}</>}</NavLink>)}
          </nav>
        </div>
        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          {!collapsed && <Button variant="ghost" className="w-full justify-start" onClick={() => void handleSignOut()} disabled={isSigningOut}>{isSigningOut ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <LogOut className="size-4" aria-hidden="true" />} Sign out</Button>}
          <button type="button" onClick={onToggle} className="mt-2 hidden h-11 w-full items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white lg:flex" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>{collapsed ? <ChevronRight className="size-4" aria-hidden="true" /> : <ChevronLeft className="size-4" aria-hidden="true" />}</button>
        </div>
      </aside>
    </>
  );
}
