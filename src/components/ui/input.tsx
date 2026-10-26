import type { InputHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "flex min-h-11 w-full rounded-[0.7rem] border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-sm leading-5 text-[var(--ink)] outline-none transition-[background-color,border-color,box-shadow,color] duration-150 placeholder:text-[var(--ink-muted)] focus-visible:border-[var(--brand)] focus-visible:ring-4 focus-visible:ring-[var(--focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--canvas)] aria-invalid:border-rose-500 aria-invalid:ring-4 aria-invalid:ring-rose-500/15 disabled:cursor-not-allowed disabled:bg-[var(--surface-subtle)] disabled:text-[var(--ink-muted)] disabled:opacity-70 read-only:bg-[var(--surface-subtle)] motion-reduce:transition-none",
        className,
      )}
      {...props}
    />
  );
}
