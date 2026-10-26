import type { ReactNode } from "react";

export function PageHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div className="min-w-0"><div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-violet-600 dark:text-violet-300">{eyebrow && <span>{eyebrow}</span>}</div><h1 className="mt-1.5 text-balance font-display text-2xl font-bold tracking-[-0.04em] text-slate-950 dark:text-white sm:text-[1.8rem]">{title}</h1>{description && <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">{description}</p>}</div>{action && <div className="shrink-0">{action}</div>}</div>;
}
