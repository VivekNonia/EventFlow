import type { ButtonHTMLAttributes } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "../../lib/utils";

type ButtonVariant = "primary" | "secondary" | "ghost" | "outline" | "danger";
type ButtonSize = "sm" | "md" | "lg" | "icon";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  loading = false,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-[0.7rem] border text-sm font-semibold transition-[background-color,border-color,box-shadow,color] duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--canvas)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none",
        variant === "primary" && "border-violet-600 bg-violet-600 text-white shadow-[0_8px_20px_-12px_rgba(109,40,217,0.8)] hover:border-violet-700 hover:bg-violet-700 active:border-violet-800 active:bg-violet-800",
        variant === "secondary" && "border-slate-900 bg-slate-900 text-white hover:bg-slate-800 dark:border-white dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100",
        variant === "outline" && "border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)] hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 dark:hover:border-violet-700 dark:hover:bg-violet-950/30 dark:hover:text-violet-300",
        variant === "ghost" && "border-transparent bg-transparent text-[var(--ink-soft)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]",
        variant === "danger" && "border-[var(--danger-line)] bg-[var(--danger-soft)] text-[var(--danger)] hover:border-rose-300 hover:bg-rose-100 dark:hover:border-rose-700 dark:hover:bg-rose-950/50",
        size === "sm" && "h-10 min-h-10 px-3.5 text-xs",
        size === "md" && "h-11 min-h-11 px-4",
        size === "lg" && "h-12 px-5",
        size === "icon" && "h-11 min-h-11 w-11 min-w-11 px-0",
        className,
      )}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
      {children}
    </button>
  );
}
