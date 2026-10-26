import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
};

export function Dialog({ open, onClose, title, description, children }: DialogProps) {
  const titleId = useId();
  const descriptionId = description ? `${titleId}-description` : undefined;
  const dialogRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const timer = window.setTimeout(() => dialogRef.current?.focus(), 0);
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", handleKeyDown);
      returnFocusRef.current?.focus();
      returnFocusRef.current = null;
    };
  }, [onClose, open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId}>
      <button type="button" className="absolute inset-0 cursor-default focus-visible:outline-none focus-visible:ring-0" aria-label="Close dialog" onClick={onClose} />
      <div ref={dialogRef} tabIndex={-1} className="relative z-10 max-h-[min(42rem,calc(100dvh-2rem))] w-full max-w-lg overflow-y-auto rounded-t-[1.25rem] border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[0_24px_80px_-24px_rgba(15,23,42,0.42)] outline-none sm:rounded-[1.25rem] dark:shadow-[0_24px_80px_-24px_rgba(0,0,0,0.7)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="font-display text-lg font-semibold text-[var(--ink)]">{title}</h2>
            {description && <p id={descriptionId} className="mt-1 text-sm leading-6 text-[var(--ink-soft)]">{description}</p>}
          </div>
          <button type="button" onClick={onClose} className="flex size-11 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-[background-color,color,box-shadow] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--focus)] motion-reduce:transition-none" aria-label="Close dialog"><X className="size-4" aria-hidden="true" /></button>
        </div>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}
