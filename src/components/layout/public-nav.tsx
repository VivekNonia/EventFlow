import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { BrandMark } from "./brand-mark";
import { ThemeToggle } from "./theme-toggle";

export function PublicNav() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const links = [
    { label: "Features", href: "/#features" },
    { label: "Discover Events", href: "/events" },
  ];

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  return (
    <header className="relative z-30 border-b border-slate-200/70 bg-white/90 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-950/85">
      <a href="#main-content" className="sr-only fixed left-4 top-4 z-[60] rounded-lg bg-[var(--surface)] px-4 py-3 text-sm font-semibold text-[var(--ink)] shadow-lg focus:not-sr-only focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--focus)]">Skip to main content</a>
      <div className="container-shell flex h-[4.5rem] items-center justify-between">
        <BrandMark />
        <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
           {links.map((link) => <a key={link.href} href={link.href} aria-current={location.pathname === link.href ? "page" : undefined} className={cn("text-sm font-medium text-slate-500 transition hover:text-slate-950 dark:text-slate-400 dark:hover:text-white", location.pathname === link.href && "text-slate-950 dark:text-white")}>{link.label}</a>)}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <ThemeToggle compact />
          <Link to="/login" className="rounded-lg px-3.5 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white">Sign in</Link>
          <Link to="/signup"><Button size="sm">Get started <span aria-hidden="true">↗</span></Button></Link>
        </div>
        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle compact />
           <button type="button" onClick={() => setOpen((value) => !value)} className="flex size-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300" aria-expanded={open} aria-controls="public-mobile-nav" aria-label={open ? "Close menu" : "Open menu"}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
       {open && <div id="public-mobile-nav" className="border-t border-slate-200 bg-white px-4 py-4 dark:border-slate-800 dark:bg-slate-950 md:hidden"><nav className="container-shell flex flex-col gap-1" aria-label="Mobile navigation">{links.map((link) => <a key={link.href} href={link.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-900">{link.label}</a>)}<div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-200 pt-3 dark:border-slate-800"><Link to="/login" onClick={() => setOpen(false)}><Button variant="outline" className="w-full">Sign in</Button></Link><Link to="/signup" onClick={() => setOpen(false)}><Button className="w-full">Get started</Button></Link></div></nav></div>}
    </header>
  );
}
