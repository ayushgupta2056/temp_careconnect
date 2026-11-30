"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import ReactMarkdown from "react-markdown";
import { Check, ImagePlus, Loader2, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea, fieldAria } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { createEvent, deleteEvent, updateEvent, type EventInput } from "../_actions/events";
import { run } from "../_lib/client";
import { slugify } from "../_lib/time";
import { ImageUpload } from "./image-upload";
import { ListEditor } from "./list-editor";
import { ACCEPT_IMAGES, uploadImage } from "./upload-client";

export type EventFormValues = {
  title: string;
  slug: string;
  tagline: string;
  description: string;
  bannerUrl: string;
  gallery: string[];
  startsAt: string;
  endsAt: string;
  venueName: string;
  venueAddress: string;
  mapsUrl: string;
  city: string;
  status: "draft" | "published" | "closed" | "completed";
  capacity: string;
  maxPerBooking: string;
  bookingOpensAt: string;
  bookingClosesAt: string;
  includes: string[];
  rules: string;
  cancellationPolicy: string;
  accent: "volt" | "flare" | "bubble" | "sky";
};

const ACCENTS = [
  { v: "volt", cls: "bg-volt", label: "Blue" },
  { v: "flare", cls: "bg-flare", label: "Signal red" },
  { v: "bubble", cls: "bg-bubble", label: "Bone" },
  { v: "sky", cls: "bg-sky", label: "Ice" },
] as const;

const STATUS_HELP: Record<EventFormValues["status"], string> = {
  draft: "Hidden from the public site.",
  published: "Visible and bookable inside the booking window.",
  closed: "Visible, but bookings are stopped.",
  completed: "Shown as a past event.",
};

function Section({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("brutal-sm bg-card p-4 sm:p-5", className)}>
      <h2 className="mb-4 text-3xl">{title}</h2>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

export function EventDetailsForm({
  eventId,
  initial,
  seats,
  bookings = 0,
}: {
  eventId?: string;
  initial: EventFormValues;
  seats?: { held: number; sold: number };
  bookings?: number;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [slugTouched, setSlugTouched] = useState(!!eventId);
  const [preview, setPreview] = useState(false);
  const [pending, start] = useTransition();
  const [deleting, startDelete] = useTransition();
  const [galleryBusy, setGalleryBusy] = useState(0);
  const galleryInput = useRef<HTMLInputElement>(null);
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);

  const set = <K extends keyof EventFormValues>(k: K, val: EventFormValues[K]) => {
    setV((p) => ({ ...p, [k]: val }));
    if (errors[k])
      setErrors((p) => {
        const n = { ...p };
        delete n[k];
        return n;
      });
  };
  const err = (k: string) => errors[k];
  const minCap = seats ? seats.held + seats.sold : 0;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const payload: EventInput = { ...v, includes: v.includes.map((x) => x.trim()).filter(Boolean) };
    start(async () => {
      const r = await run(eventId ? updateEvent(eventId, payload) : createEvent(payload));
      if (!r.ok) {
        setErrors(r.fieldErrors ?? {});
        const first = Object.keys(r.fieldErrors ?? {})[0];
        if (first) document.getElementById(`ev-${first.split(".")[0]}`)?.focus();
        return;
      }
      setErrors({});
      if (!eventId && r.data && "id" in r.data) router.push(`/admin/events/${r.data.id}?tab=categories`);
      else router.refresh();
    });
  }

  async function addGallery(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, 24 - v.gallery.length);
    setGalleryBusy(list.length);
    const urls: string[] = [];
    for (const f of list) {
      try {
        urls.push((await uploadImage(f, "events")).url);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Upload failed");
      } finally {
        setGalleryBusy((n) => n - 1);
      }
    }
    if (urls.length) setV((p) => ({ ...p, gallery: [...p.gallery, ...urls] }));
    if (galleryInput.current) galleryInput.current.value = "";
  }

  function remove() {
    if (!eventId) return;
    if (!confirm(`Delete "${v.title}"? This can't be undone.`)) return;
    startDelete(async () => {
      const r = await run(deleteEvent(eventId));
      if (r.ok) router.push("/admin/events");
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5 pb-24">
      <div className="grid gap-5 xl:grid-cols-[1fr_22rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <Section title="Basics">
            <Field id="ev-title" label="Title" required error={err("title")}>
              <Input
                {...fieldAria("ev-title", err("title"))}
                value={v.title}
                maxLength={120}
                onChange={(e) => {
                  set("title", e.target.value);
                  if (!slugTouched) set("slug", slugify(e.target.value));
                }}
                placeholder="Sunrise 5K"
              />
            </Field>
            <Field id="ev-slug" label="URL slug" required error={err("slug")} help={<>Public link: <span className="font-mono">/events/{v.slug || "…"}</span></>}>
              <Input
                {...fieldAria("ev-slug", err("slug"), true)}
                value={v.slug}
                maxLength={80}
                onChange={(e) => {
                  setSlugTouched(true);
                  set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
                }}
                className="font-mono"
              />
            </Field>
            <Field id="ev-tagline" label="Tagline" error={err("tagline")}>
              <Input {...fieldAria("ev-tagline", err("tagline"))} value={v.tagline} maxLength={200} onChange={(e) => set("tagline", e.target.value)} placeholder="Golden hour. Fresh legs. Chai at the finish." />
            </Field>
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="ev-description" className="text-sm font-bold uppercase tracking-wide">
                  Description <span className="font-normal normal-case text-muted-foreground">(Markdown)</span>
                </label>
                <div role="group" aria-label="Description view" className="flex rounded-lg border-2 border-border text-sm font-bold">
                  <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)} className={cn("rounded-l-md px-2.5 py-1", !preview && "bg-volt text-ink")}>Write</button>
                  <button type="button" aria-pressed={preview} onClick={() => setPreview(true)} className={cn("rounded-r-md px-2.5 py-1", preview && "bg-volt text-ink")}>Preview</button>
                </div>
              </div>
              {preview ? (
                <div className="prose-admin min-h-40 rounded-lg border-2 border-border bg-background p-4 text-[15px] leading-relaxed [&_a]:underline [&_h1]:text-3xl [&_h2]:text-2xl [&_li]:ml-5 [&_ol]:list-decimal [&_p]:mb-3 [&_strong]:font-bold [&_ul]:list-disc">
                  {v.description.trim() ? <ReactMarkdown>{v.description}</ReactMarkdown> : <p className="text-muted-foreground">Nothing to preview.</p>}
                </div>
              ) : (
                <Textarea id="ev-description" value={v.description} onChange={(e) => set("description", e.target.value)} rows={8} className="font-mono text-sm" placeholder={"**Bold**, _italic_, lists with - item, links [text](https://…)"} />
              )}
            </div>
          </Section>

          <Section title="When & where">
            <p className="-mt-2 text-sm text-muted-foreground">All times are India time (IST, UTC+5:30).</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="ev-startsAt" label="Starts" required error={err("startsAt")}>
                <Input {...fieldAria("ev-startsAt", err("startsAt"))} type="datetime-local" value={v.startsAt} onChange={(e) => set("startsAt", e.target.value)} />
              </Field>
              <Field id="ev-endsAt" label="Ends" error={err("endsAt")}>
                <Input {...fieldAria("ev-endsAt", err("endsAt"))} type="datetime-local" value={v.endsAt} min={v.startsAt || undefined} onChange={(e) => set("endsAt", e.target.value)} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="ev-venueName" label="Venue name" error={err("venueName")}>
                <Input {...fieldAria("ev-venueName", err("venueName"))} value={v.venueName} onChange={(e) => set("venueName", e.target.value)} placeholder="Cubbon Park, Gate 3" />
              </Field>
              <Field id="ev-city" label="City" error={err("city")}>
                <Input {...fieldAria("ev-city", err("city"))} value={v.city} onChange={(e) => set("city", e.target.value)} placeholder="Bengaluru" />
              </Field>
            </div>
            <Field id="ev-venueAddress" label="Address" error={err("venueAddress")}>
              <Textarea {...fieldAria("ev-venueAddress", err("venueAddress"))} value={v.venueAddress} onChange={(e) => set("venueAddress", e.target.value)} rows={2} className="min-h-20" />
            </Field>
            <Field id="ev-mapsUrl" label="Google Maps link" error={err("mapsUrl")}>
              <Input {...fieldAria("ev-mapsUrl", err("mapsUrl"))} type="url" inputMode="url" value={v.mapsUrl} onChange={(e) => set("mapsUrl", e.target.value)} placeholder="https://maps.app.goo.gl/…" />
            </Field>
          </Section>

          <Section title="Booking">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="ev-capacity"
                label="Total capacity"
                required
                error={err("capacity")}
                help={seats ? `${seats.sold} sold · ${seats.held} on hold now · minimum ${minCap}` : "Overall cap across all run categories."}
              >
                <Input {...fieldAria("ev-capacity", err("capacity"), true)} type="number" inputMode="numeric" min={minCap} value={v.capacity} onChange={(e) => set("capacity", e.target.value)} />
              </Field>
              <Field id="ev-maxPerBooking" label="Max people per booking" required error={err("maxPerBooking")} help="1–50 runners in one checkout.">
                <Input {...fieldAria("ev-maxPerBooking", err("maxPerBooking"), true)} type="number" inputMode="numeric" min={1} max={50} value={v.maxPerBooking} onChange={(e) => set("maxPerBooking", e.target.value)} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="ev-bookingOpensAt" label="Bookings open" error={err("bookingOpensAt")} help="Leave empty to open right away.">
                <Input {...fieldAria("ev-bookingOpensAt", err("bookingOpensAt"), true)} type="datetime-local" value={v.bookingOpensAt} onChange={(e) => set("bookingOpensAt", e.target.value)} />
              </Field>
              <Field id="ev-bookingClosesAt" label="Bookings close" error={err("bookingClosesAt")} help="Leave empty to close at the start time.">
                <Input {...fieldAria("ev-bookingClosesAt", err("bookingClosesAt"), true)} type="datetime-local" value={v.bookingClosesAt} onChange={(e) => set("bookingClosesAt", e.target.value)} />
              </Field>
            </div>
            <div>
              <p className="mb-1.5 text-sm font-bold uppercase tracking-wide" id="ev-includes-label">What&apos;s included</p>
              <ListEditor id="ev-includes" items={v.includes} onChange={(x) => set("includes", x)} placeholder="Finisher medal" addLabel="Add perk" />
              {err("includes") && <p className="mt-1 text-sm font-semibold text-danger">{err("includes")}</p>}
            </div>
            <Field id="ev-rules" label="Rules" error={err("rules")} help="One rule per line.">
              <Textarea {...fieldAria("ev-rules", err("rules"), true)} value={v.rules} onChange={(e) => set("rules", e.target.value)} rows={4} />
            </Field>
            <Field id="ev-cancellationPolicy" label="Cancellation policy" error={err("cancellationPolicy")}>
              <Textarea {...fieldAria("ev-cancellationPolicy", err("cancellationPolicy"))} value={v.cancellationPolicy} onChange={(e) => set("cancellationPolicy", e.target.value)} rows={3} />
            </Field>
          </Section>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Section title="Status">
            <Field id="ev-status" label="Status" required help={STATUS_HELP[v.status]} error={err("status")}>
              <Select {...fieldAria("ev-status", err("status"), true)} value={v.status} onChange={(e) => set("status", e.target.value as EventFormValues["status"])}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="closed">Closed</option>
                <option value="completed">Completed</option>
              </Select>
            </Field>
            <fieldset>
              <legend className="mb-1.5 text-sm font-bold uppercase tracking-wide">Accent colour</legend>
              <div className="flex flex-wrap gap-2">
                {ACCENTS.map((a) => (
                  <label key={a.v} className="relative w-14 cursor-pointer">
                    <input type="radio" name="accent" value={a.v} checked={v.accent === a.v} onChange={() => set("accent", a.v)} className="peer sr-only" />
                    <span className={cn("grid size-12 place-items-center rounded-lg border-2 border-ink text-ink shadow-brutal-sm peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring", a.cls)}>
                      {v.accent === a.v && <Check aria-hidden className="size-6" strokeWidth={3} />}
                    </span>
                    <span className="mt-1 block text-center text-xs font-semibold">{a.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </Section>

          <Section title="Banner">
            <ImageUpload folder="events" label="banner" value={v.bannerUrl} onChange={(u) => set("bannerUrl", u)} />
            {err("bannerUrl") && <p className="text-sm font-semibold text-danger">{err("bannerUrl")}</p>}
            <p className="text-xs text-muted-foreground">Screen readers announce the banner with the event title. Without a banner the site shows generated poster art in the accent colour.</p>
          </Section>

          <Section title="Event photos">
            {v.gallery.length > 0 && (
              <ul className="grid grid-cols-3 gap-2">
                {v.gallery.map((u, i) => (
                  <li key={u} className="group relative aspect-square overflow-hidden rounded-lg border-2 border-border">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={u} alt={`Event photo ${i + 1}`} className="size-full object-cover" />
                    <button
                      type="button"
                      onClick={() => set("gallery", v.gallery.filter((x) => x !== u))}
                      className="absolute right-1 top-1 grid size-7 place-items-center rounded-md border-2 border-ink bg-paper text-ink"
                      aria-label={`Remove photo ${i + 1}`}
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <label className="press inline-flex h-10 w-fit cursor-pointer items-center gap-2 rounded-full border border-foreground/25 px-4 font-display text-lg text-foreground hover:border-foreground focus-within:outline focus-within:outline-[3px] focus-within:outline-ring">
              {galleryBusy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ImagePlus className="size-5" aria-hidden />}
              {galleryBusy ? `Uploading ${galleryBusy}…` : "Add photos"}
              <input ref={galleryInput} type="file" multiple accept={ACCEPT_IMAGES} className="sr-only" onChange={(e) => addGallery(e.target.files)} disabled={!!galleryBusy} />
            </label>
            {err("gallery") && <p className="text-sm font-semibold text-danger">{err("gallery")}</p>}
          </Section>

          {eventId && (
            <Section title="Danger zone">
              <p className="text-sm text-muted-foreground">
                {v.status === "draft" && bookings === 0
                  ? "This draft has no bookings, so it can be deleted."
                  : `Only drafts without bookings can be deleted${bookings ? ` (this one has ${bookings})` : ""}. Set the status to Closed to stop bookings instead.`}
              </p>
              <Button type="button" variant="danger" size="sm" onClick={remove} loading={deleting} disabled={initial.status !== "draft" || bookings > 0} className="w-fit">
                <Trash2 aria-hidden /> Delete event
              </Button>
            </Section>
          )}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t-[3px] border-border bg-background/95 px-4 py-3 backdrop-blur lg:left-[15.5rem]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 sm:px-2 lg:px-4">
          <p className="text-sm font-semibold text-muted-foreground" aria-live="polite">
            {Object.keys(errors).length ? <span className="text-danger">Fix {Object.keys(errors).length} field{Object.keys(errors).length === 1 ? "" : "s"} above</span> : dirty ? "Unsaved changes" : "All changes saved"}
          </p>
          <Button type="submit" loading={pending} size="sm">
            {!pending && <Save aria-hidden />} {eventId ? "Save details" : "Create event"}
          </Button>
        </div>
      </div>
    </form>
  );
}
