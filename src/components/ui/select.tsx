import type { SelectHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "min-h-11 w-full appearance-none rounded-[0.7rem] border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 pr-9 text-sm leading-5 text-[var(--ink)] outline-none transition-[background-color,border-color,box-shadow,color] duration-150 focus-visible:border-[var(--brand)] focus-visible:ring-4 focus-visible:ring-[var(--focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--canvas)] disabled:cursor-not-allowed disabled:bg-[var(--surface-subtle)] disabled:text-[var(--ink-muted)] disabled:opacity-70 motion-reduce:transition-none",
        className,
      )}
      {...props}
    />
  );
}
