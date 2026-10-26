import { AlertCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../ui/button";
import { Card } from "../ui/card";

type AuthStatePanelProps = {
  title?: string;
  description?: string;
};

export function AuthStatePanel({ title = "Authentication is unavailable", description = "The EVENTFLOW backend could not complete this request. Try again in a moment." }: AuthStatePanelProps) {
  return <Card className="w-full max-w-md p-6 sm:p-8"><span className="flex size-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-300"><AlertCircle className="size-5" /></span><h1 className="mt-5 font-display text-2xl font-bold tracking-[-0.05em] text-slate-950 dark:text-white">{title}</h1><p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{description}</p><Link to="/" className="mt-6 inline-flex"><Button variant="outline">Back to EVENTFLOW</Button></Link></Card>;
}
