import { ArrowLeft, KeyRound } from "lucide-react";
import { Link } from "react-router-dom";
import { BrandMark } from "../../components/layout/brand-mark";
import { ThemeToggle } from "../../components/layout/theme-toggle";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";

export function ResetPasswordPage() {
  return <div className="min-h-screen bg-[var(--canvas)]"><div className="flex h-[4.5rem] items-center justify-between border-b border-slate-200 bg-white px-5 dark:border-slate-800 dark:bg-slate-950 sm:px-8"><BrandMark /><ThemeToggle compact /></div><main className="flex min-h-[calc(100vh-4.5rem)] items-center justify-center px-4 py-12 sm:px-8"><Card className="w-full max-w-md p-6 sm:p-8"><span className="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300"><KeyRound className="size-5" /></span><h1 className="mt-5 font-display text-2xl font-bold tracking-[-0.05em] text-slate-950 dark:text-white">Password recovery unavailable</h1><p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">Password recovery email is not configured, but signed-in users can change their password from Settings.</p><div className="mt-6 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-800 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">Sign in, open Settings, and use the Change password form to update your password.</div><div className="mt-6 flex flex-col gap-3 sm:flex-row"><Link to="/login" className="flex-1"><Button className="w-full">Go to sign in</Button></Link><Link to="/" className="flex-1"><Button variant="outline" className="w-full"><ArrowLeft className="size-4" /> Back home</Button></Link></div></Card></main></div>;
}
