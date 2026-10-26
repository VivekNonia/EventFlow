import { useState } from "react";
import { Outlet } from "react-router-dom";
import { Sidebar } from "../components/layout/sidebar";
import { DashboardTopbar } from "../components/layout/dashboard-topbar";

export function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <div className="min-h-screen bg-[var(--canvas)]">
      <a href="#main-content" className="sr-only fixed left-4 top-4 z-[60] rounded-lg bg-[var(--surface)] px-4 py-3 text-sm font-semibold text-[var(--ink)] shadow-lg focus:not-sr-only focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--focus)]">Skip to main content</a>
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((value) => !value)} mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />
      <div className={collapsed ? "min-h-screen transition-[padding] duration-200 lg:pl-[78px]" : "min-h-screen transition-[padding] duration-200 lg:pl-[254px]"}>
        <DashboardTopbar onMenu={() => setMobileOpen(true)} />
        <main id="main-content" tabIndex={-1} className="px-4 py-6 outline-none sm:px-6 lg:px-8 lg:py-8"><Outlet /></main>
      </div>
    </div>
  );
}
