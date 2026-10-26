import { Component, type ErrorInfo, type ReactNode } from "react";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./auth/auth-context";
import { Button } from "./components/ui/button";
import { ToastProvider } from "./components/ui/toast";
import { ThemeProvider } from "./hooks/use-theme";
import { AppRoutes } from "./routes/AppRoutes";

type ErrorBoundaryState = { hasError: boolean };

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("EVENTFLOW render error", error, info);
  }

  render() {
    if (this.state.hasError) {
      return <div className="flex min-h-screen items-center justify-center bg-[var(--canvas)] px-6"><div className="max-w-md rounded-2xl border border-[var(--danger-line)] bg-[var(--surface)] p-8 text-center shadow-[var(--shadow-card)]" role="alert"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--danger)]">Something went wrong</p><h1 className="mt-3 font-display text-2xl font-bold text-[var(--ink)]">The workspace needs a refresh.</h1><p className="mt-3 text-sm leading-6 text-[var(--ink-soft)]">This page hit an unexpected rendering error. Refresh to try the workspace again.</p><Button className="mt-6" onClick={() => window.location.reload()}>Reload workspace</Button></div></div>;
    }
    return this.props.children;
  }
}

export function App() {
  return <AppErrorBoundary><ThemeProvider><ToastProvider><AuthProvider><BrowserRouter><AppRoutes /></BrowserRouter></AuthProvider></ToastProvider></ThemeProvider></AppErrorBoundary>;
}
