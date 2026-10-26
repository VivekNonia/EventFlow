import { CalendarDays, Check, Edit3, UserRound } from "lucide-react";
import type { ActivityItem } from "../../types";
import { cn } from "../../lib/utils";

const icons = { calendar: CalendarDays, user: UserRound, check: Check, edit: Edit3 };

export function ActivityFeed({ items }: { items: ActivityItem[] }) {
  return <div className="space-y-5">{items.map((item) => { const Icon = icons[item.icon]; return <div key={item.id} className="flex gap-3"><span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", item.icon === "check" ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300" : item.icon === "user" ? "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300" : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300")}><Icon className="size-4" /></span><div className="min-w-0 flex-1"><div className="flex flex-col justify-between gap-0.5 sm:flex-row"><p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{item.title}</p><span className="text-[11px] text-slate-400">{item.time}</span></div><p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{item.detail}</p></div></div>; })}</div>;
}
