import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "../../lib/utils";

export type TabItem = { label: string; value: string; count?: number };

export function Tabs({ items, active, onChange }: { items: TabItem[]; active: string; onChange: (value: string) => void }) {
  const tablistRef = useRef<HTMLDivElement>(null);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
    const next = items[nextIndex];
    if (!next) return;
    onChange(next.value);
    tablistRef.current?.querySelector<HTMLButtonElement>(`[data-tab-value="${CSS.escape(next.value)}"]`)?.focus();
  }

  return (
    <div ref={tablistRef} className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800" role="tablist" aria-label="Sections">
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={active === item.value}
          data-tab-value={item.value}
          tabIndex={active === item.value ? 0 : -1}
          onKeyDown={(event) => handleKeyDown(event, items.indexOf(item))}
          onClick={() => onChange(item.value)}
          className={cn(
            "-mb-px inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-1.5 text-sm font-semibold text-slate-500 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-white",
            active === item.value ? "border-violet-600 text-violet-700 dark:text-violet-300" : "border-transparent",
          )}
        >
          {item.label}
          {item.count !== undefined && <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] dark:bg-slate-800">{item.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function TabPanel({ children, active }: { children: ReactNode; active: boolean }) {
  return active ? <div role="tabpanel">{children}</div> : null;
}
