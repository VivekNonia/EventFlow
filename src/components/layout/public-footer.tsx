import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { BrandMark } from "./brand-mark";

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="container-shell grid gap-10 py-12 sm:grid-cols-[1.4fr_1fr_1fr] sm:py-16">
        <div>
          <BrandMark variant="footer" size="lg" />
          <p className="mt-4 max-w-xs text-sm leading-6 text-slate-500 dark:text-slate-400">The considered way to create, manage, and grow events people remember.</p>
          <p className="mt-6 max-w-sm text-xs leading-5 text-slate-400">Explore public events without an account. Sign in when you are ready to manage your own workspace.</p>
        </div>
        <FooterGroup title="Product" links={[{ label: "Features", href: "/#features" }, { label: "Discover events", href: "/events" }, { label: "Create an account", href: "/signup" }]} />
        <FooterGroup title="Workspace" links={[{ label: "Sign in", href: "/login" }, { label: "Organizer dashboard", href: "/dashboard" }, { label: "Back to home", href: "/" }]} />
      </div>
      <div className="container-shell flex flex-col gap-2 border-t border-slate-200 py-5 text-xs text-slate-400 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between"><span>© 2026 EVENTFLOW. Events that move with you.</span><span className="inline-flex items-center gap-1">CREATE. MANAGE. FLOW. <ArrowUpRight className="size-3" aria-hidden="true" /></span></div>
    </footer>
  );
}

function FooterGroup({ title, links }: { title: string; links: Array<{ label: string; href: string }> }) {
  return <div><h3 className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">{title}</h3><ul className="mt-4 space-y-3">{links.map((link) => <li key={link.label}><Link to={link.href} className="text-sm text-slate-600 transition hover:text-violet-700 dark:text-slate-400 dark:hover:text-violet-300">{link.label}</Link></li>)}</ul></div>;
}
