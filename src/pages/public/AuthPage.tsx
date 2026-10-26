import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/auth-context";
import { BrandMark } from "../../components/layout/brand-mark";
import { ThemeToggle } from "../../components/layout/theme-toggle";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { FormField } from "../../components/ui/form-field";
import { Input } from "../../components/ui/input";

type AuthMode = "login" | "signup" | "forgot";
type AuthValues = { fullName: string; email: string; password: string; confirmPassword: string };

const initialValues: AuthValues = { fullName: "", email: "", password: "", confirmPassword: "" };

export function AuthPage({ mode }: { mode: AuthMode }) {
  const { signIn, signUp, requestPasswordReset } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [values, setValues] = useState(initialValues);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const copy = getCopy(mode);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    const validationError = validate(mode, values);
    if (validationError) {
      setError(validationError);
      return;
    }
    setIsSubmitting(true);
    try {
      if (mode === "login") {
        await signIn(values.email.trim(), values.password);
        navigate(getRedirectPath(location.state), { replace: true });
      } else if (mode === "signup") {
        await signUp(values.email.trim(), values.password, values.fullName.trim());
        navigate(getRedirectPath(location.state), { replace: true });
      } else {
        await requestPasswordReset(values.email.trim());
        setMessage("Password recovery email is not configured. Sign in, then use Settings to change your password.");
      }
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "We could not complete that request.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return <AuthFrame><Card className="w-full max-w-md p-6 sm:p-8"><div className="mb-8"><span className="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300"><LockKeyhole className="size-5" /></span><h1 className="mt-5 font-display text-2xl font-bold tracking-[-0.05em] text-slate-950 dark:text-white">{copy.title}</h1><p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{copy.description}</p></div>{message && <div role="status" className="mb-5 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-800 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">{message}</div>}{error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm leading-6 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200">{error}</div>}<form onSubmit={handleSubmit} className="space-y-4" noValidate>{mode === "signup" && <FormField label="Full name" htmlFor="auth-full-name" required><Input id="auth-full-name" name="name" autoComplete="name" value={values.fullName} onChange={(event) => setValues({ ...values, fullName: event.target.value })} placeholder="Your full name" required /></FormField>}<FormField label="Email address" htmlFor="auth-email" required><Input id="auth-email" name="email" type="email" autoComplete="email" value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} placeholder="you@example.com" required /></FormField>{mode !== "forgot" && <><FormField label="Password" htmlFor="auth-password" required><PasswordInput id="auth-password" name="password" value={values.password} visible={showPassword} onToggle={() => setShowPassword((current) => !current)} onChange={(value) => setValues({ ...values, password: value })} autoComplete={mode === "login" ? "current-password" : "new-password"} /></FormField>{mode === "signup" && <FormField label="Confirm password" htmlFor="auth-confirm-password" required><Input id="auth-confirm-password" name="confirm-password" type="password" autoComplete="new-password" value={values.confirmPassword} onChange={(event) => setValues({ ...values, confirmPassword: event.target.value })} placeholder="••••••••" required /></FormField>}</>}{mode === "login" && <div className="flex justify-end"><Link to="/forgot-password" className="text-xs font-semibold text-violet-700 hover:text-violet-800 dark:text-violet-300">Forgot password?</Link></div>}<Button type="submit" className="w-full" loading={isSubmitting}>{copy.action}<ArrowRight className="size-4" /></Button></form><p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">{copy.alternate}</p></Card></AuthFrame>;
}

function AuthFrame({ children }: { children: ReactNode }) {
  return <div className="grid min-h-screen bg-[var(--canvas)] lg:grid-cols-[0.88fr_1.12fr]"><div className="hidden flex-col justify-between bg-slate-950 p-10 text-white lg:flex"><BrandMark variant="footer" size="lg" light /><div><p className="max-w-md font-display text-4xl font-bold leading-tight tracking-[-0.06em]">Create space for the work that makes an event unforgettable.</p><div className="mt-8 space-y-3">{["A single source of truth for every detail", "Calm tools built for thoughtful organizers", "Secure cookie-session authentication in the local backend"].map((item) => <div key={item} className="flex items-center gap-2 text-sm text-slate-300"><span className="flex size-5 items-center justify-center rounded-full bg-violet-500/20 text-violet-300"><Check className="size-3" aria-hidden="true" /></span>{item}</div>)}</div></div><p className="text-xs text-slate-500">CREATE. MANAGE. FLOW.</p></div><div className="flex flex-col"><div className="flex h-[4.5rem] items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800 sm:px-8"><BrandMark /><ThemeToggle compact /></div><main id="main-content" tabIndex={-1} className="flex flex-1 items-center justify-center px-4 py-12 outline-none sm:px-8">{children}</main><div className="px-5 pb-6 text-center sm:px-8"><Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"><ArrowLeft className="size-3.5" aria-hidden="true" /> Back to home</Link></div></div></div>;
}

function PasswordInput({ id, name, value, visible, onToggle, onChange, autoComplete }: { id: string; name: string; value: string; visible: boolean; onToggle: () => void; onChange: (value: string) => void; autoComplete: "current-password" | "new-password" }) {
  return <div className="relative"><Input id={id} name={name} type={visible ? "text" : "password"} autoComplete={autoComplete} value={value} onChange={(event) => onChange(event.target.value)} placeholder="••••••••" className="pr-12" required /><button type="button" onClick={onToggle} className="absolute right-1.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200" aria-label={visible ? "Hide password" : "Show password"}>{visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}</button></div>;
}

function getCopy(mode: AuthMode) {
  return {
    login: { title: "Welcome back", description: "Pick up where you left off.", action: "Sign in", alternate: <>New to EVENTFLOW? <Link to="/signup" className="font-bold text-violet-700 dark:text-violet-300">Create an account</Link></> },
    signup: { title: "Start your flow", description: "A calmer workspace for your next great event.", action: "Create account", alternate: <>Already have an account? <Link to="/login" className="font-bold text-violet-700 dark:text-violet-300">Sign in</Link></> },
    forgot: { title: "Password help", description: "Password recovery email is not configured.", action: "View password instructions", alternate: <>Remember your password? <Link to="/login" className="font-bold text-violet-700 dark:text-violet-300">Back to sign in</Link></> },
  }[mode];
}

function validate(mode: AuthMode, values: AuthValues) {
  if (!values.email.trim() || !/^\S+@\S+\.\S+$/.test(values.email.trim())) return "Enter a valid email address.";
  if (mode === "forgot") return null;
  if (mode === "signup" && !values.fullName.trim()) return "Enter your full name.";
  if (values.password.length < 8) return "Your password must be at least 8 characters.";
  if (mode === "signup" && values.password !== values.confirmPassword) return "Your passwords do not match.";
  return null;
}

function getRedirectPath(state: unknown) {
  if (state && typeof state === "object" && "from" in state && typeof state.from === "string" && state.from.startsWith("/") && !state.from.startsWith("//")) return state.from;
  try {
    const raw = sessionStorage.getItem("eventflow-auth-return");
    if (raw) {
      sessionStorage.removeItem("eventflow-auth-return");
      const saved = JSON.parse(raw) as { path?: unknown; savedAt?: unknown };
      if (typeof saved.path === "string" && saved.path.startsWith("/events/") && !saved.path.startsWith("//") && typeof saved.savedAt === "number" && Date.now() - saved.savedAt < 10 * 60 * 1000) return saved.path;
    }
  } catch {
    // Session storage is optional; fall back to the dashboard.
  }
  return "/dashboard";
}
