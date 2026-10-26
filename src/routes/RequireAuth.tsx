import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth/auth-context";
import { AuthStatePanel } from "../components/auth/AuthStatePanel";
import { Card } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, error } = useAuth();
  const location = useLocation();

  if (status === "loading") return <CenteredState><Card className="w-full max-w-md p-6"><Skeleton className="h-10 w-10 rounded-xl" /><Skeleton className="mt-5 h-7 w-48" /><Skeleton className="mt-3 h-4 w-full" /><Skeleton className="mt-2 h-4 w-4/5" /><Skeleton className="mt-7 h-10 w-full" /></Card></CenteredState>;
  if (status === "error") return <CenteredState><AuthStatePanel title="We could not restore your session" description={error ?? "Refresh the page or sign in again."} /></CenteredState>;
  if (status === "unauthenticated") return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  return <>{children}</>;
}

function CenteredState({ children }: { children: ReactNode }) {
  return <div className="flex min-h-screen items-center justify-center bg-[var(--canvas)] px-4 py-12">{children}</div>;
}
