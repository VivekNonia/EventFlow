import { ArrowLeft, CalendarDays, Clock3, Globe, ImagePlus, Info, MapPin, UploadCloud } from "lucide-react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../../auth/auth-context";
import { PageHeader } from "../../components/layout/page-header";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { FormField } from "../../components/ui/form-field";
import { Input } from "../../components/ui/input";
import { Select } from "../../components/ui/select";
import { Skeleton } from "../../components/ui/skeleton";
import { Textarea } from "../../components/ui/textarea";
import { useToast } from "../../components/ui/toast";
import { decimalToMinorUnits, minorUnitsToDecimal } from "../../lib/money";
import { zonedDateTimeParts, zonedDateTimeToIso } from "../../lib/timezone";
import { eventService, type EventInput } from "../../services/event-service";
import type { EventRecord } from "../../types";

type FormState = {
  title: string;
  description: string;
  category: string;
  date: string;
  time: string;
  startMilliseconds: number;
  endDate: string;
  endTime: string;
  endMilliseconds: number;
  timezone: string;
  location: string;
  venueAddress: string;
  eventType: "in_person" | "online" | "hybrid";
  meetingUrl: string;
  coverImageUrl: string;
  capacity: string;
  priceMode: "free" | "paid";
  price: string;
  currency: string;
  status: "draft" | "published";
  visibility: "public" | "private";
};

function hostTimezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function dateInTimezone(value: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: timezone }).formatToParts(value);
  const result = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${result.year}-${result.month}-${result.day}`;
}

function tomorrow(timezone = hostTimezone()) {
  const value = new Date();
  value.setDate(value.getDate() + 1);
  return dateInTimezone(value, timezone);
}

function isDateOnly(value: string | null): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

function fromEvent(event: EventRecord): FormState {
  const timezone = event.timezone || hostTimezone();
  const start = event.startAt ? zonedDateTimeParts(event.startAt, timezone) : { date: event.date || tomorrow(timezone), time: "09:00:00", milliseconds: 0 };
  const end = event.endAt ? zonedDateTimeParts(event.endAt, timezone) : { date: start.date, time: "10:00:00", milliseconds: 0 };
  const fee = event.registrationFeeMinor ?? 0;
  return {
    title: event.title,
    description: event.description,
    category: event.category,
    date: start.date,
    time: start.time,
    startMilliseconds: start.milliseconds,
    endDate: end.date,
    endTime: end.time,
    endMilliseconds: end.milliseconds,
    timezone,
    location: event.venueName ?? event.location,
    venueAddress: event.venueAddress ?? "",
    eventType: event.eventType ?? "in_person",
    meetingUrl: event.meetingUrl ?? "",
    coverImageUrl: event.coverImageUrl ?? "",
    capacity: String(event.capacity),
    priceMode: fee > 0 ? "paid" : "free",
    price: fee > 0 ? minorUnitsToDecimal(fee, event.currency || "INR") : "0",
    currency: event.currency || "INR",
    status: event.status === "published" ? "published" : "draft",
    visibility: event.visibility ?? "public",
  };
}

function initialForm(date?: string): FormState {
  const timezone = hostTimezone();
  const startDate = date && isDateOnly(date) ? date : tomorrow(timezone);
  return { title: "", description: "", category: "Conference", date: startDate, time: "09:00:00", startMilliseconds: 0, endDate: startDate, endTime: "10:00:00", endMilliseconds: 0, timezone, location: "", venueAddress: "", eventType: "in_person", meetingUrl: "", coverImageUrl: "", capacity: "100", priceMode: "free", price: "0", currency: "INR", status: "draft", visibility: "public" };
}

const COVER_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_COVER_IMAGE_SIZE = 5 * 1024 * 1024;

function CoverImageField({
  value,
  file,
  disabled,
  onFileChange,
  onImageUrlChange,
}: {
  value: string;
  file: File | null;
  disabled: boolean;
  onFileChange: (file: File | null) => void;
  onImageUrlChange: (value: string) => void;
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const nextFile = event.currentTarget.files?.[0] ?? null;
    event.currentTarget.value = "";
    if (!nextFile) return;
    if (!COVER_IMAGE_TYPES.includes(nextFile.type)) {
      setError("Choose a JPEG, PNG, or WebP image.");
      return;
    }
    if (nextFile.size > MAX_COVER_IMAGE_SIZE) {
      setError("Cover images must be 5 MB or smaller.");
      return;
    }
    setError(null);
    onFileChange(nextFile);
    onImageUrlChange("");
  }

  const imageUrl = previewUrl ?? value;
  const isUploadedImage = value.startsWith("/uploads/event-covers/");
  return (
    <div className="space-y-4">
      {imageUrl && (
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900">
          <img src={imageUrl} alt="Event cover preview" className="aspect-[16/7] w-full object-cover" />
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onFileChange(null);
              onImageUrlChange("");
              setError(null);
            }}
            className="absolute right-3 top-3 rounded-lg bg-slate-950/75 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-950 disabled:opacity-50"
          >
            Remove image
          </button>
        </div>
      )}
      <FormField label="Upload your cover image" htmlFor="event-cover-file" hint="JPEG, PNG, or WebP · maximum 5 MB">
        <label
          htmlFor="event-cover-file"
          className="flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-5 transition hover:border-violet-300 hover:bg-violet-50/50 focus-within:border-violet-400 focus-within:ring-4 focus-within:ring-violet-500/10 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-violet-700 dark:hover:bg-violet-950/20"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
            <UploadCloud className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">{imageUrl ? "Choose a different image" : "Browse your device"}</span>
            <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">Add a visual to help your event stand out.</span>
          </span>
          <input
            id="event-cover-file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={disabled}
            onChange={chooseFile}
          />
        </label>
      </FormField>
      {error && <p className="text-sm text-rose-600 dark:text-rose-400" role="alert">{error}</p>}
      <FormField label="Or paste an image URL" htmlFor="event-cover-image">
        <div className="relative">
          <ImagePlus className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Input
            id="event-cover-image"
            type="url"
            value={isUploadedImage ? "" : value}
            onChange={(event) => {
              onFileChange(null);
              onImageUrlChange(event.target.value);
            }}
            placeholder="https://images.example.com/event.jpg"
            className="pl-9"
            disabled={disabled}
          />
        </div>
      </FormField>
    </div>
  );
}

function EventScheduleSection({
  form,
  update,
}: {
  form: FormState;
  update: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
}) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="border-b border-slate-100 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/50">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
            <CalendarDays className="size-5" aria-hidden="true" />
          </span>
          <div>
            <CardTitle>Date &amp; time</CardTitle>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Set when your event begins and ends.</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pt-5">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50/80 to-white p-4 dark:border-violet-900/50 dark:from-violet-950/30 dark:to-slate-900">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-white text-violet-700 shadow-sm dark:bg-slate-800 dark:text-violet-300">
                <Clock3 className="size-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">Starts</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Doors open and event begins</p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Start date" htmlFor="event-date" required>
                <Input id="event-date" type="date" value={form.date} onChange={(event) => update("date", event.target.value)} className="bg-white font-medium dark:bg-slate-950" required />
              </FormField>
              <FormField label="Start time" htmlFor="event-start" required>
                <Input id="event-start" type="time" step="1" value={form.time} onChange={(event) => update("time", event.target.value)} className="bg-white font-medium dark:bg-slate-950" required />
              </FormField>
            </div>
          </div>
          <div className="space-y-4 rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50/80 to-white p-4 dark:border-sky-900/50 dark:from-sky-950/25 dark:to-slate-900">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-white text-sky-700 shadow-sm dark:bg-slate-800 dark:text-sky-300">
                <Clock3 className="size-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">Ends</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">When the event wraps up</p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="End date" htmlFor="event-end-date" required>
                <Input id="event-end-date" type="date" value={form.endDate} onChange={(event) => update("endDate", event.target.value)} className="bg-white font-medium dark:bg-slate-950" required />
              </FormField>
              <FormField label="End time" htmlFor="event-end" required>
                <Input id="event-end" type="time" step="1" value={form.endTime} onChange={(event) => update("endTime", event.target.value)} className="bg-white font-medium dark:bg-slate-950" required />
              </FormField>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="mb-3 flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-white text-slate-600 shadow-sm dark:bg-slate-800 dark:text-slate-300">
              <Globe className="size-4" aria-hidden="true" />
            </span>
            <div>
              <label htmlFor="event-timezone" className="text-sm font-semibold text-slate-900 dark:text-white">Event timezone</label>
              <p className="text-xs text-slate-500 dark:text-slate-400">Start and end times use this local timezone.</p>
            </div>
          </div>
          <Input id="event-timezone" value={form.timezone} onChange={(event) => update("timezone", event.target.value)} placeholder="e.g. Asia/Kolkata" required />
        </div>
      </CardContent>
    </Card>
  );
}

export function EventEditorPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState<FormState>(() => {
    const next = initialForm(searchParams.get("date") ?? undefined);
    const timezone = searchParams.get("timezone");
    return timezone ? { ...next, timezone } : next;
  });
  const [existingEvent, setExistingEvent] = useState<EventRecord | null>(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [coverImageFile, setCoverImageFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const isEditing = Boolean(id);

  useEffect(() => {
    if (!dirty || saving) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty, saving]);

  useEffect(() => {
    if (id) return;
    const timezone = profile?.timezone;
    if (!timezone) return;
    setForm((current) => current.timezone === hostTimezone() ? { ...current, timezone } : current);
  }, [id, profile?.timezone]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    void eventService.getManage(id).then((event) => {
      if (!active) return;
      setExistingEvent(event);
      setForm(fromEvent(event));
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "We could not load this event.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setDirty(true);
    setForm((current) => ({ ...current, [key]: value }));
  }

  function buildInput(): EventInput {
    const originalStart = existingEvent?.startAt && existingEvent.timezone === form.timezone ? zonedDateTimeParts(existingEvent.startAt, form.timezone) : null;
    const originalEnd = existingEvent?.endAt && existingEvent.timezone === form.timezone ? zonedDateTimeParts(existingEvent.endAt, form.timezone) : null;
    const startUnchanged = Boolean(originalStart && originalStart.date === form.date && originalStart.time === form.time && originalStart.milliseconds === form.startMilliseconds);
    const endUnchanged = Boolean(originalEnd && originalEnd.date === form.endDate && originalEnd.time === form.endTime && originalEnd.milliseconds === form.endMilliseconds);
    const start = startUnchanged ? existingEvent?.startAt ?? "" : zonedDateTimeToIso(form.date, form.time, form.timezone, form.startMilliseconds);
    const end = endUnchanged ? existingEvent?.endAt ?? "" : zonedDateTimeToIso(form.endDate, form.endTime, form.timezone, form.endMilliseconds);
    if (new Date(end).getTime() <= new Date(start).getTime()) throw new Error("The end date and time must be after the start date and time.");
    const registrationFeeMinor = form.priceMode === "paid" ? decimalToMinorUnits(form.price, form.currency) : 0;
    if (form.priceMode === "paid" && registrationFeeMinor <= 0) throw new Error("Paid events must have a price greater than zero.");
    return {
      title: form.title.trim(),
      short_description: form.description.trim().slice(0, 500) || null,
      description: form.description.trim() || null,
      cover_image_url: form.coverImageUrl.trim() || null,
      category: form.category || null,
      event_type: form.eventType,
      start_at: start,
      end_at: end,
      timezone: form.timezone,
      venue_name: form.eventType === "online" ? null : form.location.trim() || null,
      venue_address: form.eventType === "online" ? null : form.venueAddress.trim() || null,
      meeting_url: form.eventType === "in_person" ? null : form.meetingUrl.trim() || null,
      capacity: Math.max(1, Number(form.capacity) || 1),
      visibility: form.visibility,
      registration_fee_minor: registrationFeeMinor,
      currency: form.currency || "INR",
    };
  }

  function validateBeforeSave() {
    if (!form.capacity.trim() || !Number.isInteger(Number(form.capacity)) || Number(form.capacity) < 1) {
      return "Capacity must be a whole number greater than zero.";
    }
    if (form.status !== "published") return null;
    if (!form.title.trim()) return "Add an event name before publishing.";
    if (!form.description.trim()) return "Add a description before publishing so attendees know what to expect.";
    if (!form.category.trim()) return "Choose a category before publishing.";
    if (form.eventType !== "online" && (!form.location.trim() || !form.venueAddress.trim())) return "Add both a venue name and venue address for an in-person event.";
    if (form.eventType !== "in_person" && !/^https?:\/\//i.test(form.meetingUrl.trim())) return "Add an http or https meeting URL for an online or hybrid event.";
    try {
      const start = zonedDateTimeToIso(form.date, form.time, form.timezone, form.startMilliseconds);
      const end = zonedDateTimeToIso(form.endDate, form.endTime, form.timezone, form.endMilliseconds);
      if (new Date(start).getTime() <= Date.now()) return "Choose a future start date and time before publishing.";
      if (new Date(end).getTime() <= new Date(start).getTime()) return "The end date and time must be after the start date and time.";
    } catch (cause) {
      return cause instanceof Error ? cause.message : "Choose a valid date, time, and timezone before publishing.";
    }
    if (form.priceMode === "paid") {
      try {
        if (decimalToMinorUnits(form.price, form.currency) <= 0) return "Paid events must have a price greater than zero.";
      } catch (cause) {
        return cause instanceof Error ? cause.message : "Enter a valid price and three-letter currency code.";
      }
    }
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const validationError = validateBeforeSave();
      if (validationError) {
        setError(validationError);
        return;
      }
      const input = buildInput();
      if (coverImageFile) {
        input.cover_image_url = await eventService.uploadCoverImage(coverImageFile);
        setForm((current) => ({ ...current, coverImageUrl: input.cover_image_url ?? "" }));
        setCoverImageFile(null);
      }
      let saved: EventRecord;
      if (existingEvent) {
        saved = await eventService.update(existingEvent.id, input);
      } else {
        saved = await eventService.create(input);
        // Keep the successful create immediately so a later publish failure can be retried as an update.
        setExistingEvent(saved);
      }
      if (form.status === "published" && saved.status === "draft") {
        saved = await eventService.publish(saved.id);
        setExistingEvent(saved);
      }
      if (form.status === "draft" && saved.status === "published") {
        saved = await eventService.unpublish(saved.id);
        setExistingEvent(saved);
      }
      setDirty(false);
      toast(existingEvent || isEditing ? "Event changes saved." : form.status === "published" ? "Event created and published." : "Draft saved.");
      navigate(`/dashboard/events/${saved.id}`);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "The event could not be saved.";
      setError(message);
      toast(message, "error");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="space-y-6"><Skeleton className="h-5 w-32" /><Skeleton className="h-9 w-64" /><div className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]"><Skeleton className="h-[28rem] rounded-xl" /><Skeleton className="h-80 rounded-xl" /></div></div>;
   if (error && isEditing && !existingEvent) return <Card><div className="p-6 text-sm text-rose-600" role="alert">{error}</div></Card>;

  return <div>
    <Link to={isEditing ? `/dashboard/events/${id}` : "/dashboard/events"} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-violet-700 dark:text-slate-400 dark:hover:text-violet-300"><ArrowLeft className="size-4" /> Back to events</Link>
    <PageHeader eyebrow={isEditing ? "Events / Edit" : "Events / New"} title={isEditing ? "Edit event" : "Create an event"} description="Shape the essentials, save a draft, and publish when the details are ready." />
     {error && <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300" role="alert" aria-live="polite">{error}</div>}
     <form onSubmit={handleSubmit} className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]" noValidate>
      <div className="space-y-6">
        <Card><CardHeader><CardTitle>Event basics</CardTitle></CardHeader><CardContent className="space-y-5"><FormField label="Event name" htmlFor="event-name" required><Input id="event-name" value={form.title} onChange={(event) => update("title", event.target.value)} placeholder="e.g. Product design breakfast" required /></FormField><FormField label="Description" htmlFor="event-description" hint="Give attendees the context they need to decide if this is for them."><Textarea id="event-description" value={form.description} onChange={(event) => update("description", event.target.value)} placeholder="What will people experience?" required /></FormField><div className="grid gap-5 sm:grid-cols-2"><FormField label="Category" htmlFor="event-category" required><Select id="event-category" value={form.category} onChange={(event) => update("category", event.target.value)}><option>Conference</option><option>Networking</option><option>Workshop</option><option>Talk</option></Select></FormField><FormField label="Capacity" htmlFor="event-capacity"><Input id="event-capacity" type="number" value={form.capacity} onChange={(event) => update("capacity", event.target.value)} min="1" required /></FormField></div><CoverImageField value={form.coverImageUrl} file={coverImageFile} disabled={saving} onFileChange={setCoverImageFile} onImageUrlChange={(value) => update("coverImageUrl", value)} /></CardContent></Card>
        <EventScheduleSection form={form} update={update} />
        <Card><CardHeader><CardTitle className="flex items-center gap-2"><MapPin className="size-5 text-violet-500" /> Location</CardTitle></CardHeader><CardContent className="space-y-5"><FormField label="Event format" htmlFor="event-type"><Select id="event-type" value={form.eventType} onChange={(event) => update("eventType", event.target.value as FormState["eventType"])}><option value="in_person">In person</option><option value="online">Online</option><option value="hybrid">Hybrid</option></Select></FormField>{form.eventType !== "online" && <><FormField label="Venue name" htmlFor="event-location"><Input id="event-location" value={form.location} onChange={(event) => update("location", event.target.value)} placeholder="Venue or meeting space" /></FormField><FormField label="Venue address" htmlFor="event-address"><Input id="event-address" value={form.venueAddress} onChange={(event) => update("venueAddress", event.target.value)} placeholder="Street, city, or access details" /></FormField></>}{form.eventType !== "in_person" && <FormField label="Meeting URL" htmlFor="event-meeting-url"><Input id="event-meeting-url" type="url" value={form.meetingUrl} onChange={(event) => update("meetingUrl", event.target.value)} placeholder="https://..." /></FormField>}</CardContent></Card>
      </div>
      <div className="space-y-6"><Card><CardHeader><CardTitle>Registration price</CardTitle></CardHeader><CardContent className="space-y-5"><FormField label="Price mode" htmlFor="event-price-mode"><Select id="event-price-mode" value={form.priceMode} onChange={(event) => update("priceMode", event.target.value as FormState["priceMode"])}><option value="free">Free</option><option value="paid">Paid</option></Select></FormField>{form.priceMode === "paid" && <div className="grid gap-4 sm:grid-cols-[1fr_7rem]"><FormField label="Price" htmlFor="event-price" hint="Enter major currency units; the saved value uses exact minor units."><Input id="event-price" inputMode="decimal" value={form.price} onChange={(event) => update("price", event.target.value)} placeholder="0.00" required /></FormField><FormField label="Currency" htmlFor="event-currency"><Input id="event-currency" value={form.currency} onChange={(event) => update("currency", event.target.value.toUpperCase().slice(0, 3))} maxLength={3} required /></FormField></div>}<div className="flex gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500 dark:bg-slate-900 dark:text-slate-400"><Info className="mt-0.5 size-4 shrink-0 text-violet-500" /><span>Checkout is not available yet. Paid events can show a fee, but registrations are not charged in this phase.</span></div></CardContent></Card><Card><CardHeader><CardTitle>Publishing</CardTitle></CardHeader><CardContent className="space-y-5"><FormField label="Visibility" htmlFor="event-visibility"><Select id="event-visibility" value={form.visibility} onChange={(event) => update("visibility", event.target.value as FormState["visibility"])}><option value="public">Public</option><option value="private">Private</option></Select></FormField><FormField label="Status" htmlFor="event-status" hint="Published events appear on the public events page."><Select id="event-status" value={form.status} onChange={(event) => update("status", event.target.value as FormState["status"])}><option value="draft">Draft</option><option value="published">Published</option></Select></FormField></CardContent></Card><div className="flex justify-end gap-3"><Link to={isEditing ? `/dashboard/events/${id}` : "/dashboard/events"}><Button type="button" variant="outline">Cancel</Button></Link><Button type="submit" loading={saving}>{isEditing ? "Save changes" : "Create event"}</Button></div></div>
    </form>
  </div>;
}
