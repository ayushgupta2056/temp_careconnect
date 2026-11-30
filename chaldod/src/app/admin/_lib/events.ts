import "server-only";
import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema as s } from "@/lib/db";
import type { Event } from "@/lib/db/schema";
import { DEFAULT_FORM_FIELDS } from "@/lib/form-schema";
import type { EventFormValues } from "../_components/event-details-form";
import { dateToIstInput } from "./time";

export function eventToForm(e: Event): EventFormValues {
  return {
    title: e.title,
    slug: e.slug,
    tagline: e.tagline,
    description: e.description,
    bannerUrl: e.bannerUrl ?? "",
    gallery: e.gallery ?? [],
    startsAt: dateToIstInput(e.startsAt),
    endsAt: dateToIstInput(e.endsAt),
    venueName: e.venueName,
    venueAddress: e.venueAddress,
    mapsUrl: e.mapsUrl ?? "",
    city: e.city,
    status: e.status,
    capacity: String(e.capacity),
    maxPerBooking: String(e.maxPerBooking),
    bookingOpensAt: dateToIstInput(e.bookingOpensAt),
    bookingClosesAt: dateToIstInput(e.bookingClosesAt),
    includes: e.includes ?? [],
    rules: e.rules,
    cancellationPolicy: e.cancellationPolicy,
    accent: (["volt", "flare", "bubble", "sky"].includes(e.accent) ? e.accent : "volt") as EventFormValues["accent"],
  };
}

export const NEW_EVENT_DEFAULTS: EventFormValues = {
  title: "",
  slug: "",
  tagline: "",
  description: "",
  bannerUrl: "",
  gallery: [],
  startsAt: "",
  endsAt: "",
  venueName: "",
  venueAddress: "",
  mapsUrl: "",
  city: "Vadodara",
  status: "draft",
  capacity: "150",
  maxPerBooking: "6",
  bookingOpensAt: "",
  bookingClosesAt: "",
  includes: ["Timed run", "Finisher medal", "Hydration"],
  rules: "",
  cancellationPolicy: "",
  accent: "volt",
};

export async function listAdminEvents() {
  const db = await getDb();
  const evs = await db.select().from(s.events).orderBy(desc(s.events.startsAt));
  const counts = evs.length
    ? await db
        .select({ eventId: s.bookings.eventId, n: sql<number>`count(*)::int`, confirmed: sql<number>`count(*) filter (where ${s.bookings.status} = 'confirmed')::int` })
        .from(s.bookings)
        .where(inArray(s.bookings.eventId, evs.map((e) => e.id)))
        .groupBy(s.bookings.eventId)
    : [];
  const cats = evs.length ? await db.select({ eventId: s.runCategories.eventId, n: sql<number>`count(*)::int` }).from(s.runCategories).where(inArray(s.runCategories.eventId, evs.map((e) => e.id))).groupBy(s.runCategories.eventId) : [];
  const byE = new Map(counts.map((c) => [c.eventId, c]));
  const catN = new Map(cats.map((c) => [c.eventId, c.n]));
  return evs.map((e) => ({ ...e, bookings: byE.get(e.id)?.n ?? 0, confirmedBookings: byE.get(e.id)?.confirmed ?? 0, categoryCount: catN.get(e.id) ?? 0 }));
}

export async function getAdminEvent(id: string) {
  const db = await getDb();
  const [e] = await db.select().from(s.events).where(eq(s.events.id, id));
  if (!e) return null;
  const cats = await db.select().from(s.runCategories).where(eq(s.runCategories.eventId, id)).orderBy(asc(s.runCategories.sortOrder), asc(s.runCategories.createdAt));
  const attCounts = cats.length
    ? await db.select({ categoryId: s.attendees.categoryId, n: sql<number>`count(*)::int` }).from(s.attendees).where(inArray(s.attendees.categoryId, cats.map((c) => c.id))).groupBy(s.attendees.categoryId)
    : [];
  const attN = new Map(attCounts.map((r) => [r.categoryId, r.n]));
  const versions = await db.select().from(s.eventFormSchemas).where(eq(s.eventFormSchemas.eventId, id)).orderBy(desc(s.eventFormSchemas.version));
  const vCounts = await db
    .select({ v: s.bookings.formVersion, n: sql<number>`count(*)::int` })
    .from(s.bookings)
    .where(eq(s.bookings.eventId, id))
    .groupBy(s.bookings.formVersion);
  const vN = new Map(vCounts.map((r) => [r.v, r.n]));
  const bookings = vCounts.reduce((n, r) => n + r.n, 0);
  const volunteers = await db
    .select({ id: s.profiles.id, name: s.profiles.name, email: s.profiles.email, active: s.profiles.active })
    .from(s.profiles)
    .where(eq(s.profiles.role, "volunteer"))
    .orderBy(asc(s.profiles.name));
  const assigned = await db.select({ profileId: s.volunteerAssignments.profileId }).from(s.volunteerAssignments).where(eq(s.volunteerAssignments.eventId, id));

  return {
    event: e,
    categories: cats.map((c) => ({
      id: c.id,
      name: c.name,
      distanceM: c.distanceM,
      description: c.description,
      pricePaise: c.pricePaise,
      capacity: c.capacity,
      seatsHeld: c.seatsHeld,
      seatsSold: c.seatsSold,
      active: c.active,
      attendeeCount: attN.get(c.id) ?? 0,
    })),
    versions: versions.length
      ? versions.map((v) => ({ version: v.version, createdAt: v.createdAt.toISOString(), fields: v.fields, bookings: vN.get(v.version) ?? 0 }))
      : [{ version: e.formVersion, createdAt: e.createdAt.toISOString(), fields: DEFAULT_FORM_FIELDS, bookings }],
    bookings,
    volunteers,
    assigned: assigned.map((a) => a.profileId),
  };
}
