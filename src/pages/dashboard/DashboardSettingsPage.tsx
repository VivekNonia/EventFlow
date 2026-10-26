import { Bell, Building2, Monitor, UserRound } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useAuth } from "../../auth/auth-context";
import { getProfileEmail } from "../../lib/auth-profile";
import type { NotificationPreferences } from "../../services/preferences-service";
import type { EditableProfileUpdate } from "../../services/profile-service";
import { usePreferences } from "../../hooks/use-preferences";
import { useTheme, type Theme } from "../../hooks/use-theme";
import { PageHeader } from "../../components/layout/page-header";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { FormField } from "../../components/ui/form-field";
import { Input } from "../../components/ui/input";
import { Select } from "../../components/ui/select";
import { Tabs } from "../../components/ui/tabs";
import { useToast } from "../../components/ui/toast";

const TIMEZONE_OPTIONS = [
  "Asia/Kolkata",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Singapore",
  "Australia/Sydney",
  "UTC",
];

const NOTIFICATION_OPTIONS: Array<{ key: keyof NotificationPreferences; label: string }> = [
  { key: "registration_activity", label: "Registration activity" },
  { key: "event_reminders", label: "Event reminders" },
  { key: "weekly_summary", label: "Weekly workspace summary" },
];

export function DashboardSettingsPage() {
  const [active, setActive] = useState("profile");
  const tabs = [
    { label: "Profile", value: "profile" },
    { label: "Workspace", value: "workspace" },
    { label: "Notifications", value: "notifications" },
  ];
  const { user } = useAuth();

  return (
    <div>
      <PageHeader
        eyebrow="Workspace / Settings"
        title="Settings"
        description="Keep your organizer profile and workspace preferences in order."
      />
      <Tabs items={tabs} active={active} onChange={setActive} />
      <div className="mt-6 max-w-3xl">
        {active === "profile" && <SettingsProfile key={user?.id ?? "signed-out"} />}
        {active === "workspace" && <SettingsWorkspace key={user?.id ?? "signed-out"} userId={user?.id ?? null} />}
        {active === "notifications" && <SettingsNotifications key={user?.id ?? "signed-out"} userId={user?.id ?? null} />}
      </div>
    </div>
  );
}

function SettingsProfile() {
  const {
    user,
    profile,
    profileLoading,
    profileError,
    refreshProfile,
    updateProfile,
    updatePassword,
  } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState({ fullName: "", organizationName: "", timezone: "" });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [repairing, setRepairing] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ current: "", next: "", confirmation: "" });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const mounted = useRef(false);
  const request = useRef(0);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      request.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!profile) {
      setForm({ fullName: "", organizationName: "", timezone: "" });
      return;
    }
    setForm({
      fullName: profile.full_name ?? "",
      organizationName: profile.organization_name ?? "",
      timezone: profile.timezone,
    });
  }, [profile, user?.id]);

  async function handleRepair() {
    const currentRequest = ++request.current;
    setRepairing(true);
    setError(null);
    try {
      await refreshProfile();
      if (!mounted.current || currentRequest !== request.current) return;
    } catch (repairError) {
      if (!mounted.current || currentRequest !== request.current) return;
      setError(
        repairError instanceof Error
          ? repairError.message
          : "We could not restore your profile. Please try again.",
      );
    } finally {
      if (mounted.current && currentRequest === request.current) setRepairing(false);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const fullName = form.fullName.trim();
    const organizationName = form.organizationName.trim();
    if (!fullName) {
      setError("Enter your name before saving.");
      return;
    }
    if (fullName.length > 160 || organizationName.length > 160) {
      setError("Names must be 160 characters or fewer.");
      return;
    }
    if (!isValidTimezone(form.timezone)) {
      setError("Choose a valid timezone before saving.");
      return;
    }

    setIsSaving(true);
    const update: EditableProfileUpdate = {
      full_name: fullName,
      organization_name: organizationName || null,
      timezone: form.timezone,
    };
    const currentRequest = ++request.current;
    try {
      await updateProfile(update);
      if (!mounted.current || currentRequest !== request.current) return;
      toast("Profile details saved.");
    } catch (actionError) {
      if (!mounted.current || currentRequest !== request.current) return;
      setError(
        actionError instanceof Error
          ? actionError.message
          : "We could not save your profile. Please try again.",
      );
    } finally {
      if (mounted.current && currentRequest === request.current) setIsSaving(false);
    }
  }

  async function handlePasswordSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);
    if (!passwordForm.current) {
      setPasswordError("Enter your current password.");
      return;
    }
    if (passwordForm.next.length < 8) {
      setPasswordError("Your new password must be at least 8 characters.");
      return;
    }
    if (passwordForm.next !== passwordForm.confirmation) {
      setPasswordError("Your new passwords do not match.");
      return;
    }
    setPasswordSaving(true);
    try {
      await updatePassword(passwordForm.current, passwordForm.next);
      setPasswordForm({ current: "", next: "", confirmation: "" });
      toast("Password updated.");
    } catch (actionError) {
      setPasswordError(actionError instanceof Error ? actionError.message : "We could not update your password. Please try again.");
    } finally {
      setPasswordSaving(false);
    }
  }

  const disabled = profileLoading || isSaving || repairing;
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300">
            <UserRound className="size-5" />
          </span>
          <div>
            <CardTitle>Profile details</CardTitle>
            <p className="mt-1 text-xs text-slate-500">Update the details attached to your organizer account.</p>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {profileError && <InlineError message={profileError} />}
        {error && <InlineError message={error} />}
        <div className="mb-5">
          <FormField
            label="Email address"
            htmlFor="profile-email"
            hint="This address identifies the signed-in organizer account."
          >
            <Input
              id="profile-email"
              value={getProfileEmail(user)}
              readOnly
              aria-readonly="true"
              className="bg-slate-50 dark:bg-slate-950"
            />
          </FormField>
        </div>
        {profileLoading && <p className="mb-5 text-sm text-slate-500">Loading your profile…</p>}
        {!profileLoading && !profile ? (
          <div className="space-y-4 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/20">
            <p className="text-sm text-amber-900 dark:text-amber-200">Your profile is not available yet. Try repairing it before editing these fields.</p>
            <Button type="button" variant="outline" loading={repairing} onClick={handleRepair} disabled={!user}>
              Repair and retry
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-5">
            <FormField label="Full name" htmlFor="profile-full-name" required>
              <Input
                id="profile-full-name"
                value={form.fullName}
                maxLength={160}
                onChange={(event) => setForm({ ...form, fullName: event.target.value })}
                disabled={disabled}
                autoComplete="name"
              />
            </FormField>
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField label="Organization" htmlFor="profile-organization">
                <Input
                  id="profile-organization"
                  value={form.organizationName}
                  maxLength={160}
                  onChange={(event) => setForm({ ...form, organizationName: event.target.value })}
                  placeholder="Your organization"
                  disabled={disabled}
                />
              </FormField>
              <TimezoneField
                id="profile-timezone"
                value={form.timezone}
                onChange={(timezone) => setForm({ ...form, timezone })}
                disabled={disabled}
              />
            </div>
            <div className="flex justify-end border-t border-slate-200 pt-5 dark:border-slate-800">
              <Button type="submit" loading={isSaving} disabled={disabled || !profile}>Save profile</Button>
            </div>
          </form>
        )}
        <div className="mt-8 border-t border-slate-200 pt-6 dark:border-slate-800">
          <div className="mb-5">
            <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">Change password</h3>
            <p className="mt-1 text-xs text-slate-500">Update your password while signed in.</p>
          </div>
          {passwordError && <InlineError message={passwordError} />}
          <form onSubmit={handlePasswordSave} className="space-y-4">
            <FormField label="Current password" htmlFor="current-password" required>
              <Input id="current-password" type="password" autoComplete="current-password" value={passwordForm.current} onChange={(event) => setPasswordForm({ ...passwordForm, current: event.target.value })} disabled={passwordSaving} required />
            </FormField>
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField label="New password" htmlFor="settings-new-password" required>
                <Input id="settings-new-password" type="password" autoComplete="new-password" value={passwordForm.next} onChange={(event) => setPasswordForm({ ...passwordForm, next: event.target.value })} disabled={passwordSaving} required />
              </FormField>
              <FormField label="Confirm new password" htmlFor="settings-confirm-password" required>
                <Input id="settings-confirm-password" type="password" autoComplete="new-password" value={passwordForm.confirmation} onChange={(event) => setPasswordForm({ ...passwordForm, confirmation: event.target.value })} disabled={passwordSaving} required />
              </FormField>
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="outline" loading={passwordSaving}>Change password</Button>
            </div>
          </form>
        </div>
      </CardContent>
    </Card>
  );
}

function SettingsWorkspace({ userId }: { userId: string | null }) {
  const { preferences, loading, saving, error, refresh, save } = usePreferences(userId);
  const { theme } = useTheme();
  const { toast } = useToast();
  const [form, setForm] = useState<{ theme: Theme; timezone: string }>({ theme, timezone: "" });
  const [dirty, setDirty] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const mounted = useRef(false);
  const request = useRef(0);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      request.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!preferences || dirty) return;
    setForm({ theme: preferences.theme, timezone: preferences.timezone });
  }, [dirty, preferences]);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveError(null);
    if (!isValidTimezone(form.timezone)) {
      setSaveError("Choose a valid timezone before saving.");
      return;
    }
    const currentRequest = ++request.current;
    try {
      await save({ theme: form.theme, timezone: form.timezone });
      if (!mounted.current || currentRequest !== request.current) return;
      setDirty(false);
      toast("Workspace preferences saved.");
    } catch (actionError) {
      if (!mounted.current || currentRequest !== request.current) return;
      setSaveError(
        actionError instanceof Error
          ? actionError.message
          : "We could not save your preferences. Please try again.",
      );
    }
  }

  const disabled = loading || saving || !preferences;
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300">
            <Building2 className="size-5" />
          </span>
          <div>
            <CardTitle>Workspace preferences</CardTitle>
            <p className="mt-1 text-xs text-slate-500">Choose the appearance and timezone used for your workspace.</p>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading && <p className="mb-5 text-sm text-slate-500">Loading your preferences…</p>}
        {error && <PreferenceError message={error} onRetry={() => void refresh()} />}
        {saveError && saveError !== error && <InlineError message={saveError} />}
        <form onSubmit={handleSave} className="space-y-5">
          <FormField label="Appearance" htmlFor="workspace-theme" hint="Changes are saved to workspace preferences when you submit this form.">
            <Select
              id="workspace-theme"
              value={form.theme}
              onChange={(event) => {
                setDirty(true);
                setForm({ ...form, theme: event.target.value as Theme });
              }}
              disabled={disabled}
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </Select>
          </FormField>
          <TimezoneField
            id="workspace-timezone"
            label="Workspace timezone"
            value={form.timezone}
            onChange={(timezone) => {
              setDirty(true);
              setForm({ ...form, timezone });
            }}
            disabled={disabled}
          />
          <div className="flex justify-end border-t border-slate-200 pt-5 dark:border-slate-800">
            <Button type="submit" loading={saving} disabled={disabled}>Save workspace preferences</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function SettingsNotifications({ userId }: { userId: string | null }) {
  const { preferences, loading, saving, error, refresh, save } = usePreferences(userId);
  const { toast } = useToast();
  const [form, setForm] = useState<NotificationPreferences>({});
  const [dirty, setDirty] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const mounted = useRef(false);
  const request = useRef(0);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      request.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!preferences || dirty) return;
    setForm(readNotificationPreferences(preferences.notification_preferences));
  }, [dirty, preferences]);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveError(null);
    const currentRequest = ++request.current;
    try {
      await save({ notification_preferences: form });
      if (!mounted.current || currentRequest !== request.current) return;
      setDirty(false);
      toast("Notification preferences saved.");
    } catch (actionError) {
      if (!mounted.current || currentRequest !== request.current) return;
      setSaveError(
        actionError instanceof Error
          ? actionError.message
          : "We could not save your preferences. Please try again.",
      );
    }
  }

  const disabled = loading || saving || !preferences;
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-300">
            <Bell className="size-5" />
          </span>
          <div>
            <CardTitle>Notification preferences</CardTitle>
            <p className="mt-1 text-xs text-slate-500">Save which organizer updates should be enabled for this workspace.</p>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading && <p className="mb-5 text-sm text-slate-500">Loading your preferences…</p>}
        {error && <PreferenceError message={error} onRetry={() => void refresh()} />}
        {saveError && saveError !== error && <InlineError message={saveError} />}
        <form onSubmit={handleSave} className="space-y-1">
          {NOTIFICATION_OPTIONS.map(({ key, label }) => (
            <label key={key} className="flex min-h-14 items-center justify-between rounded-xl p-3 transition hover:bg-slate-50 dark:hover:bg-slate-800">
              <span className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-200">
                <span className="flex size-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800"><Monitor className="size-4" /></span>
                {label}
              </span>
              <input
                type="checkbox"
                checked={Boolean(form[key])}
                onChange={(event) => {
                  setDirty(true);
                  setForm({ ...form, [key]: event.target.checked });
                }}
                disabled={disabled}
                className="size-5 accent-violet-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--focus)]"
              />
            </label>
          ))}
          <p className="pt-3 text-xs text-slate-500">These preferences are saved to your workspace. No email delivery service is configured.</p>
          <div className="flex items-center justify-end border-t border-slate-200 pt-5 dark:border-slate-800">
            <Button type="submit" loading={saving} disabled={disabled}>Save notifications</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function TimezoneField({
  id,
  label = "Timezone",
  value,
  onChange,
  disabled,
}: {
  id: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const options = useMemo(
    () => value && !TIMEZONE_OPTIONS.includes(value) ? [value, ...TIMEZONE_OPTIONS] : TIMEZONE_OPTIONS,
    [value],
  );

  return (
    <FormField label={label} htmlFor={id}>
      <Select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      >
        {!value && <option value="">Select a timezone</option>}
        {options.map((timezone) => (
          <option key={timezone} value={timezone}>{timezoneLabel(timezone)}</option>
        ))}
      </Select>
    </FormField>
  );
}

function timezoneLabel(timezone: string) {
  if (timezone === "Asia/Kolkata") return "India Standard Time (IST)";
  if (timezone === "America/New_York") return "Eastern Time (ET)";
  if (timezone === "America/Los_Angeles") return "Pacific Time (PT)";
  if (timezone === "UTC") return "Coordinated Universal Time (UTC)";
  return timezone;
}

function isValidTimezone(timezone: string) {
  if (!timezone) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format();
    return true;
  } catch {
    return false;
  }
}

function readNotificationPreferences(value: unknown): NotificationPreferences {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const record = value as Record<string, unknown>;
  return {
    ...(typeof record.registration_activity === "boolean" ? { registration_activity: record.registration_activity } : {}),
    ...(typeof record.event_reminders === "boolean" ? { event_reminders: record.event_reminders } : {}),
    ...(typeof record.weekly_summary === "boolean" ? { weekly_summary: record.weekly_summary } : {}),
  };
}

function InlineError({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200"
    >
      {message}
    </div>
  );
}

function PreferenceError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="mb-5 space-y-3">
      <InlineError message={message} />
      <Button type="button" variant="outline" onClick={onRetry}>Retry</Button>
    </div>
  );
}
