import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertCircle, Check, Info, X } from "lucide-react";
import { cn } from "../../lib/utils";

type ToastTone = "success" | "error" | "info";
type ToastItem = { id: number; message: string; tone: ToastTone };
type ToastContextValue = { toast: (message: string, tone?: ToastTone) => void };
const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Map<number, number>());
  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) window.clearTimeout(timer);
    timers.current.delete(id);
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);
  const toast = useCallback((message: string, tone: ToastTone = "success") => {
    const id = nextId.current + 1;
    nextId.current = id;
    setItems((current) => [...current, { id, message, tone }]);
    timers.current.set(id, window.setTimeout(() => dismiss(id), 3800));
  }, [dismiss]);

  useEffect(() => () => { timers.current.forEach((timer) => window.clearTimeout(timer)); timers.current.clear(); }, []);

  const value = useMemo(() => ({ toast }), [toast]);
  return <ToastContext.Provider value={value}>{children}<div className="fixed bottom-4 right-4 z-50 grid max-w-[calc(100%-2rem)] gap-2 sm:bottom-5 sm:right-5" aria-live="polite">{items.map((item) => <div key={item.id} role={item.tone === "error" ? "alert" : "status"} className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950 px-4 py-3 text-sm font-medium text-white shadow-2xl dark:border-slate-700"><span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full", item.tone === "error" ? "bg-rose-400/20 text-rose-300" : item.tone === "info" ? "bg-blue-400/20 text-blue-300" : "bg-emerald-400/20 text-emerald-300")}>{item.tone === "error" ? <AlertCircle className="size-3" aria-hidden="true" /> : item.tone === "info" ? <Info className="size-3" aria-hidden="true" /> : <Check className="size-3" aria-hidden="true" />}</span><span>{item.message}</span><button type="button" onClick={() => dismiss(item.id)} className="ml-2 flex size-11 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Dismiss notification"><X className="size-4" aria-hidden="true" /></button></div>)}</div></ToastContext.Provider>;
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider");
  return context;
}
