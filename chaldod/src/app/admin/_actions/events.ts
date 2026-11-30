"use server";

import bcrypt from "bcryptjs";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, schema as s } from "@/lib/db";
import { requireRole } from "@/lib/auth/session";
import { audit } from "@/lib/services/audit";
import { DEFAULT_FORM_FIELDS, formFieldSchema } from "@/lib/form-schema";
import { rupeesToPaise } from "@/lib/money";
import { isOwnUploadUrl } from "@/lib/storage";
import type { ActionResult } from "../_lib/types";
import { actorOf, dbErrorMessage, zodFieldErrors } from "../_lib/server";
import { istInputToDate } from "../_lib/time";
import { validateFormFields } from "../_lib/form-rules";

const imageUrl = z
  .string()
  .trim()
  .max(500)
  .refine((u) => isOwnUploadUrl(u) || /^https:\/\/[^\s]+$/.test(u), "Use an uploaded image or an https:// URL");
const optUrl = z.union([z.literal(""), z.url({ protocol: /^https?$/, message: "Enter a full URL starting with https://" }).max(1000)]);
const istDate = z.string().refine((v) => !!istInputToDate(v), "Pick a date and time");
const optIstDate = z.union([z.literal(""), istDate]);

const eventInput = z
  .object({
    title: z.string().trim().min(2, "Give the event a title").max(120),
    slug: z.string().trim().min(2, "Slug is required").max(80).regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and dashes only"),
    tagline: z.string().trim().max(200),
    description: z.string().max(20_000),
    bannerUrl: z.union([z.literal(""), imageUrl]),
    gallery: z.array(imageUrl).max(24),
    startsAt: istDate,
    endsAt: optIstDate,
    venueName: z.string().trim().max(120),
    venueAddress: z.string().trim().max(400),
    mapsUrl: optUrl,
    city: z.string().trim().max(80),
    status: z.enum(["draft", "published", "closed", "completed"]),
    capacity: z.coerce.number({ message: "Enter a number" }).int("Whole numbers only").min(0).max(100_000),
    maxPerBooking: z.coerce.number({ message: "Enter a number" }).int().min(1, "At least 1").max(50, "At most 50"),
    bookingOpensAt: optIstDate,
    bookingClosesAt: optIstDate,
    includes: z.array(z.string().trim().min(1).max(100)).max(20),
    rules: z.string().max(5000),
    cancellationPolicy: z.string().max(3000),
    accent: z.enum(["volt", "flare", "bubble", "sky"]),
  })
  .superRefine((v, ctx) => {
    const start = istInputToDate(v.startsAt);
    const end = istInputToDate(v.endsAt);
    if (start && end && end <= start) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "End must be after the start" });
    const o = istInputToDate(v.bookingOpensAt);
    const c = istInputToDate(v.bookingClosesAt);
    if (o && c && c <= o) ctx.addIssue({ code: "custom", path: ["bookingClosesAt"], message: "Booking must close after it opens" });
  });
export type EventInput = z.input<typeof eventInput>;

function toRow(v: z.infer<typeof eventInput>) {
  return {
    title: v.title,
    slug: v.slug,
    tagline: v.tagline,
    description: v.description,
    bannerUrl: v.bannerUrl || null,
    gallery: v.gallery,
    startsAt: istInputToDate(v.startsAt)!,
    endsAt: istInputToDate(v.endsAt),
    venueName: v.venueName,
    venueAddress: v.venueAddress,
    mapsUrl: v.mapsUrl || null,
    city: v.city,
    status: v.status,
    capacity: v.capacity,
    maxPerBooking: v.maxPerBooking,
    bookingOpensAt: istInputToDate(v.bookingOpensAt),
    bookingClosesAt: istInputToDate(v.bookingClosesAt),
    includes: v.includes,
    rules: v.rules,
    cancellationPolicy: v.cancellationPolicy,
    accent: v.accent,
  };
}

function revalidateEvent(id?: string) {
  revalidatePath("/admin/events");
  if (id) revalidatePath(`/admin/events/${id}`);
  revalidatePath("/", "layout"); // public pages (home, /events/[slug]) show this data
}

const uuid = z.uuid();

async function slugTaken(slug: string, exceptId?: string) {
  const db = await getDb();
  const [row] = await db
    .select({ id: s.events.id })
    .from(s.events)
    .where(exceptId ? and(eq(s.events.slug, slug), ne(s.events.id, exceptId)) : eq(s.events.slug, slug));
  return !!row;
}

export async function createEvent(raw: EventInput): Promise<ActionResult<{ id: string }>> {
  const session = await requireRole("admin");
  const parsed = eventInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: zodFieldErrors(parsed.error) };
  if (await slugTaken(parsed.data.slug)) return { ok: false, error: "That slug is taken.", fieldErrors: { slug: "Another event already uses this slug" } };
  const db = await getDb();
  try {
    const id = await db.transaction(async (tx) => {
      const [ev] = await tx.insert(s.events).values({ ...toRow(parsed.data), formVersion: 1 }).returning({ id: s.events.id });
      await tx.insert(s.eventFormSchemas).values({ eventId: ev.id, version: 1, fields: DEFAULT_FORM_FIELDS });
      await audit(tx, { entity: "event", entityId: ev.id, action: "created", to: parsed.data.status, actor: actorOf(session) });
      return ev.id;
    });
    revalidateEvent(id);
    return { ok: true, message: "Event created. Add run categories next.", data: { id } };
  } catch (e) {
    console.error("[admin] createEvent", e);
    return { ok: false, error: dbErrorMessage(e) };
  }
}

export async function updateEvent(id: string, raw: EventInput): Promise<ActionResult> {
  const session = await requireRole("admin");
  if (!uuid.safeParse(id).success) return { ok: false, error: "Unknown event." };
  const parsed = eventInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: zodFieldErrors(parsed.error) };
  if (await slugTaken(parsed.data.slug, id)) return { ok: false, error: "That slug is taken.", fieldErrors: { slug: "Another event already uses this slug" } };
  const db = await getDb();
  try {
    const res = await db.transaction(async (tx): Promise<ActionResult> => {
      const [ev] = await tx.select().from(s.events).where(eq(s.events.id, id)).for("update");
      if (!ev) return { ok: false, error: "Event not found." };
      const used = ev.seatsHeld + ev.seatsSold;
      if (parsed.data.capacity < used) {
        return {
          ok: false,
          error: `Capacity can't go below ${used}: ${ev.seatsSold} seats are sold and ${ev.seatsHeld} are on hold right now.`,
          fieldErrors: { capacity: `Minimum ${used} (${ev.seatsSold} sold + ${ev.seatsHeld} on hold)` },
        };
      }
      await tx.update(s.events).set({ ...toRow(parsed.data), updatedAt: new Date() }).where(eq(s.events.id, id));
      await audit(tx, {
        entity: "event",
        entityId: id,
        action: "updated",
        from: ev.status,
        to: parsed.data.status,
        actor: actorOf(session),
        meta: ev.capacity !== parsed.data.capacity ? { capacity: [ev.capacity, parsed.data.capacity] } : undefined,
      });
      return { ok: true, message: "Event saved" };
    });
    if (res.ok) revalidateEvent(id);
    return res;
  } catch (e) {
    console.error("[admin] updateEvent", e);
    return { ok: false, error: dbErrorMessage(e) };
  }
}

export async function setEventStatus(id: string, status: string): Promise<ActionResult> {
  const session = await requireRole("admin");
  const p = z.object({ id: uuid, status: z.enum(["draft", "published", "closed", "completed"]) }).safeParse({ id, status });
  if (!p.success) return { ok: false, error: "Invalid status." };
  const db = await getDb();
  const [ev] = await db.select({ status: s.events.status }).from(s.events).where(eq(s.events.id, id));
  if (!ev) return { ok: false, error: "Event not found." };
  await db.update(s.events).set({ status: p.data.status, updatedAt: new Date() }).where(eq(s.events.id, id));
  await audit(db, { entity: "event", entityId: id, action: "status", from: ev.status, to: p.data.status, actor: actorOf(session) });
  revalidateEvent(id);
  return { ok: true, message: `Status set to ${p.data.status}` };
}

export async function deleteEvent(id: string): Promise<ActionResult> {
  const session = await requireRole("admin");
  if (!uuid.safeParse(id).success) return { ok: false, error: "Unknown event." };
  const db = await getDb();
  const [ev] = await db.select().from(s.events).where(eq(s.events.id, id));
  if (!ev) return { ok: false, error: "Event not found." };
  if (ev.status !== "draft") return { ok: false, error: "Only draft events can be deleted. Set the status to Closed instead to stop bookings." };
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.bookings).where(eq(s.bookings.eventId, id));
  if (n > 0) return { ok: false, error: `This event has ${n} booking${n === 1 ? "" : "s"}, so it can't be deleted. Set the status to Closed instead.` };
  await db.delete(s.events).where(eq(s.events.id, id));
  await audit(db, { entity: "event", entityId: id, action: "deleted", actor: actorOf(session), meta: { title: ev.title, slug: ev.slug } });
  revalidateEvent();
  return { ok: true, message: "Event deleted" };
}

/* ─────────────── run categories ─────────────── */

const categoryInput = z.object({
  name: z.string().trim().min(1, "Name it (e.g. 5K)").max(40),
  price: z.string().trim().refine((v) => {
    try {
      rupeesToPaise(v);
      return true;
    } catch {
      return false;
    }
  }, "Enter a price in rupees, e.g. 399 or 399.50"),
  capacity: z.coerce.number({ message: "Enter a number" }).int("Whole numbers only").min(0).max(100_000),
  distanceKm: z.union([z.literal(""), z.coerce.number({ message: "Enter km, e.g. 5" }).min(0).max(500)]),
  description: z.string().trim().max(200),
  active: z.boolean(),
});
export type CategoryInput = z.input<typeof categoryInput>;

function catValues(v: z.infer<typeof categoryInput>) {
  return {
    name: v.name,
    pricePaise: rupeesToPaise(v.price),
    capacity: v.capacity,
    distanceM: v.distanceKm === "" ? null : Math.round(Number(v.distanceKm) * 1000),
    description: v.description,
    active: v.active,
  };
}

export async function createCategory(eventId: string, raw: CategoryInput): Promise<ActionResult<{ id: string }>> {
  const session = await requireRole("admin");
  if (!uuid.safeParse(eventId).success) return { ok: false, error: "Unknown event." };
  const parsed = categoryInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: zodFieldErrors(parsed.error) };
  const db = await getDb();
  const [ev] = await db.select({ id: s.events.id }).from(s.events).where(eq(s.events.id, eventId));
  if (!ev) return { ok: false, error: "Event not found." };
  const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${s.runCategories.sortOrder}), -1)::int` }).from(s.runCategories).where(eq(s.runCategories.eventId, eventId));
  const [row] = await db.insert(s.runCategories).values({ ...catValues(parsed.data), eventId, sortOrder: max + 1 }).returning({ id: s.runCategories.id });
  await audit(db, { entity: "event", entityId: eventId, action: "category_created", actor: actorOf(session), meta: { categoryId: row.id, name: parsed.data.name } });
  revalidateEvent(eventId);
  return { ok: true, message: `${parsed.data.name} added`, data: { id: row.id } };
}

export async function updateCategory(id: string, raw: CategoryInput): Promise<ActionResult> {
  const session = await requireRole("admin");
  if (!uuid.safeParse(id).success) return { ok: false, error: "Unknown category." };
  const parsed = categoryInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: zodFieldErrors(parsed.error) };
  const db = await getDb();
  try {
    const res = await db.transaction(async (tx): Promise<ActionResult & { eventId?: string }> => {
      const [c] = await tx.select().from(s.runCategories).where(eq(s.runCategories.id, id)).for("update");
      if (!c) return { ok: false, error: "Category not found." };
      const used = c.seatsHeld + c.seatsSold;
      if (parsed.data.capacity < used) {
        return {
          ok: false,
          error: `${c.name} capacity can't go below ${used} (${c.seatsSold} sold + ${c.seatsHeld} on hold).`,
          fieldErrors: { capacity: `Minimum ${used}` },
        };
      }
      const v = catValues(parsed.data);
      await tx.update(s.runCategories).set(v).where(eq(s.runCategories.id, id));
      const changes: Record<string, unknown> = {};
      if (c.pricePaise !== v.pricePaise) changes.pricePaise = [c.pricePaise, v.pricePaise];
      if (c.capacity !== v.capacity) changes.capacity = [c.capacity, v.capacity];
      if (c.active !== v.active) changes.active = v.active;
      if (c.name !== v.name) changes.name = [c.name, v.name];
      await audit(tx, { entity: "event", entityId: c.eventId, action: "category_updated", actor: actorOf(session), meta: { categoryId: id, ...changes } });
      return { ok: true, message: `${v.name} saved`, eventId: c.eventId };
    });
    if (res.ok) revalidateEvent(res.eventId);
    return res.ok ? { ok: true, message: res.message } : res;
  } catch (e) {
    console.error("[admin] updateCategory", e);
    return { ok: false, error: dbErrorMessage(e) };
  }
}

export async function setCategoryActive(id: string, active: boolean): Promise<ActionResult> {
  const session = await requireRole("admin");
  if (!uuid.safeParse(id).success || typeof active !== "boolean") return { ok: false, error: "Invalid request." };
  const db = await getDb();
  const [c] = await db.update(s.runCategories).set({ active }).where(eq(s.runCategories.id, id)).returning();
  if (!c) return { ok: false, error: "Category not found." };
  await audit(db, { entity: "event", entityId: c.eventId, action: active ? "category_activated" : "category_deactivated", actor: actorOf(session), meta: { categoryId: id } });
  revalidateEvent(c.eventId);
  return { ok: true, message: active ? `${c.name} is bookable again` : `${c.name} hidden from booking` };
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  const session = await requireRole("admin");
  if (!uuid.safeParse(id).success) return { ok: false, error: "Unknown category." };
  const db = await getDb();
  const [c] = await db.select().from(s.runCategories).where(eq(s.runCategories.id, id));
  if (!c) return { ok: false, error: "Category not found." };
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.attendees).where(eq(s.attendees.categoryId, id));
  if (n > 0 || c.seatsHeld + c.seatsSold > 0) {
    return { ok: false, error: `${c.name} has ${n} attendee${n === 1 ? "" : "s"}, so it can't be deleted. Deactivate it instead to stop new bookings.` };
  }
  try {
    await db.delete(s.runCategories).where(eq(s.runCategories.id, id));
  } catch (e) {
    console.error("[admin] deleteCategory", e);
    return { ok: false, error: `${c.name} is referenced by bookings. Deactivate it instead.` };
  }
  await audit(db, { entity: "event", entityId: c.eventId, action: "category_deleted", actor: actorOf(session), meta: { categoryId: id, name: c.name } });
  revalidateEvent(c.eventId);
  return { ok: true, message: `${c.name} deleted` };
}

export async function reorderCategories(eventId: string, ids: string[]): Promise<ActionResult> {
  await requireRole("admin");
  const p = z.object({ eventId: uuid, ids: z.array(uuid).max(50) }).safeParse({ eventId, ids });
  if (!p.success) return { ok: false, error: "Invalid order." };
  const db = await getDb();
  const existing = await db.select({ id: s.runCategories.id }).from(s.runCategories).where(eq(s.runCategories.eventId, eventId));
  const set = new Set(existing.map((r) => r.id));
  if (p.data.ids.length !== set.size || !p.data.ids.every((i) => set.has(i))) return { ok: false, error: "Categories changed. Refresh and try again." };
  await db.transaction(async (tx) => {
    for (const [i, cid] of p.data.ids.entries()) await tx.update(s.runCategories).set({ sortOrder: i }).where(eq(s.runCategories.id, cid));
  });
  revalidateEvent(eventId);
  return { ok: true, message: "Order saved" };
}

/* ─────────────── booking form ─────────────── */

export async function saveFormSchema(eventId: string, rawFields: unknown): Promise<ActionResult<{ version: number }>> {
  const session = await requireRole("admin");
  if (!uuid.safeParse(eventId).success) return { ok: false, error: "Unknown event." };
  const shape = z.array(formFieldSchema).max(40).safeParse(rawFields);
  if (!shape.success) return { ok: false, error: "The form has invalid fields. Check each field's settings." };
  const { fields, errors } = validateFormFields(shape.data);
  if (Object.keys(errors).length) return { ok: false, error: Object.values(errors)[0], fieldErrors: errors };
  const db = await getDb();
  const version = await db.transaction(async (tx) => {
    const [ev] = await tx.select({ id: s.events.id }).from(s.events).where(eq(s.events.id, eventId)).for("update");
    if (!ev) return null;
    const [{ max }] = await tx.select({ max: sql<number>`coalesce(max(${s.eventFormSchemas.version}), 0)::int` }).from(s.eventFormSchemas).where(eq(s.eventFormSchemas.eventId, eventId));
    const next = max + 1;
    await tx.insert(s.eventFormSchemas).values({ eventId, version: next, fields });
    await tx.update(s.events).set({ formVersion: next, updatedAt: new Date() }).where(eq(s.events.id, eventId));
    await audit(tx, { entity: "event", entityId: eventId, action: "form_saved", actor: actorOf(session), meta: { version: next, fields: fields.length } });
    return next;
  });
  if (!version) return { ok: false, error: "Event not found." };
  revalidateEvent(eventId);
  return { ok: true, message: `Form saved as version ${version}`, data: { version } };
}

/* ─────────────── scanner PIN + volunteers ─────────────── */

export async function setScannerPin(eventId: string, pin: string | null): Promise<ActionResult> {
  const session = await requireRole("admin");
  const p = z.object({ eventId: uuid, pin: z.union([z.null(), z.string().regex(/^\d{4,8}$/, "PIN must be 4–8 digits")]) }).safeParse({ eventId, pin });
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Invalid PIN", fieldErrors: zodFieldErrors(p.error) };
  const db = await getDb();
  const hash = p.data.pin ? await bcrypt.hash(p.data.pin, 10) : null;
  const [ev] = await db.update(s.events).set({ scannerPinHash: hash, updatedAt: new Date() }).where(eq(s.events.id, eventId)).returning({ id: s.events.id });
  if (!ev) return { ok: false, error: "Event not found." };
  await audit(db, { entity: "event", entityId: eventId, action: hash ? "scanner_pin_set" : "scanner_pin_cleared", actor: actorOf(session) });
  revalidatePath(`/admin/events/${eventId}`);
  return { ok: true, message: hash ? "Scanner PIN set" : "Scanner PIN cleared" };
}

const namedPinInput = z.object({
  eventId: uuid,
  name: z.string().trim().min(1, "Add the volunteer's name").max(40),
  pin: z.string().regex(/^\d{4,8}$/, "PIN must be 4–8 digits"),
});

/** Personal scanner PIN: the PIN identifies the volunteer, so check-ins carry their name. */
export async function createNamedPin(eventId: string, name: string, pin: string): Promise<ActionResult> {
  const session = await requireRole("admin");
  const p = namedPinInput.safeParse({ eventId, name, pin });
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Invalid PIN", fieldErrors: zodFieldErrors(p.error) };
  const db = await getDb();
  const [ev] = await db.select({ id: s.events.id, shared: s.events.scannerPinHash }).from(s.events).where(eq(s.events.id, eventId));
  if (!ev) return { ok: false, error: "Event not found." };
  // A PIN must map to exactly one person for this event.
  const existing = await db.select().from(s.scannerPins).where(and(eq(s.scannerPins.eventId, eventId), eq(s.scannerPins.active, true)));
  for (const e of existing) if (await bcrypt.compare(p.data.pin, e.pinHash)) return { ok: false, error: `That PIN is already used by ${e.name}. Pick another.`, fieldErrors: { pin: "Already in use" } };
  if (ev.shared && (await bcrypt.compare(p.data.pin, ev.shared))) return { ok: false, error: "That PIN is the shared event PIN. Pick another.", fieldErrors: { pin: "Already in use" } };
  if (existing.some((e) => e.name.toLowerCase() === p.data.name.toLowerCase())) return { ok: false, error: `${p.data.name} already has a PIN for this event. Revoke it first to issue a new one.`, fieldErrors: { name: "Already has a PIN" } };
  await db.insert(s.scannerPins).values({ eventId, name: p.data.name, pinHash: await bcrypt.hash(p.data.pin, 10) });
  await audit(db, { entity: "event", entityId: eventId, action: "scanner_named_pin_created", actor: actorOf(session), meta: { name: p.data.name } });
  revalidatePath(`/admin/events/${eventId}`);
  return { ok: true, message: `PIN created for ${p.data.name}` };
}

export async function revokeNamedPin(pinId: string): Promise<ActionResult> {
  const session = await requireRole("admin");
  if (!uuid.safeParse(pinId).success) return { ok: false, error: "Invalid PIN." };
  const db = await getDb();
  const [row] = await db.update(s.scannerPins).set({ active: false }).where(eq(s.scannerPins.id, pinId)).returning({ eventId: s.scannerPins.eventId, name: s.scannerPins.name });
  if (!row) return { ok: false, error: "PIN not found." };
  await audit(db, { entity: "event", entityId: row.eventId, action: "scanner_named_pin_revoked", actor: actorOf(session), meta: { name: row.name } });
  revalidatePath(`/admin/events/${row.eventId}`);
  return { ok: true, message: `${row.name}'s PIN revoked` };
}

export async function setEventVolunteers(eventId: string, profileIds: string[]): Promise<ActionResult> {
  const session = await requireRole("admin");
  const p = z.object({ eventId: uuid, profileIds: z.array(uuid).max(500) }).safeParse({ eventId, profileIds });
  if (!p.success) return { ok: false, error: "Invalid selection." };
  const db = await getDb();
  const ids = [...new Set(p.data.profileIds)];
  const valid = ids.length
    ? await db.select({ id: s.profiles.id }).from(s.profiles).where(and(inArray(s.profiles.id, ids), eq(s.profiles.role, "volunteer")))
    : [];
  if (valid.length !== ids.length) return { ok: false, error: "Some of those volunteers no longer exist. Refresh." };
  await db.transaction(async (tx) => {
    await tx.delete(s.volunteerAssignments).where(eq(s.volunteerAssignments.eventId, eventId));
    if (ids.length) await tx.insert(s.volunteerAssignments).values(ids.map((profileId) => ({ profileId, eventId }))).onConflictDoNothing();
    await audit(tx, { entity: "event", entityId: eventId, action: "volunteers_assigned", actor: actorOf(session), meta: { count: ids.length } });
  });
  revalidatePath(`/admin/events/${eventId}`);
  revalidatePath("/admin/volunteers");
  return { ok: true, message: `${ids.length} volunteer${ids.length === 1 ? "" : "s"} assigned` };
}
