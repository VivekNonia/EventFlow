import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../hooks/use-theme";
import { Tooltip } from "../ui/tooltip";

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <Tooltip label={theme === "light" ? "Use dark mode" : "Use light mode"}>
      <button
        type="button"
        onClick={toggleTheme}
        className={compact ? "flex size-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-violet-200 hover:text-violet-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-violet-700 dark:hover:text-violet-300" : "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"}
        aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
      >
        {theme === "light" ? <Moon className="size-4" /> : <Sun className="size-4" />}
        {!compact && <span>{theme === "light" ? "Dark mode" : "Light mode"}</span>}
      </button>
    </Tooltip>
  );
}
