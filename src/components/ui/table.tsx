import type { HTMLAttributes, TableHTMLAttributes, ThHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

export function TableWrap({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("w-full overflow-x-auto", className)} {...props} />;
}

export function Table({ className, ...props }: TableHTMLAttributes<HTMLTableElement>) {
  return <table className={cn("w-full min-w-[620px] text-left text-sm", className)} {...props} />;
}

export function Th({ className, scope = "col", ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return <th scope={scope} className={cn("border-b border-slate-200 px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400 dark:border-slate-800", className)} {...props} />;
}

export function Td({ className, ...props }: HTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn("border-b border-slate-100 px-4 py-4 text-slate-700 dark:border-slate-800 dark:text-slate-300", className)} {...props} />;
}
