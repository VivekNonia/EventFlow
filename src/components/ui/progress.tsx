import { cn } from "../../lib/utils";

export function Progress({ value, className }: { value: number; className?: string }) {
  const normalized = Math.min(100, Math.max(0, value));
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800", className)} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={normalized} aria-label={`${normalized}% complete`}>
      <div className="h-full rounded-full bg-violet-600 transition-all motion-reduce:transition-none" style={{ width: `${normalized}%` }} />
    </div>
  );
}
