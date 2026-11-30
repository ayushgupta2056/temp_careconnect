import "server-only";
import { and, asc, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { getDb, schema as s } from "../db";
import type { Event, RunCategory } from "../db/schema";
import { DEFAULT_FORM_FIELDS, type FormField } from "../form-schema";
import { releaseExpiredHolds } from "./bookings";
import { getSettings } from "./settings";

export type CategoryView = RunCategory & { remaining: number };
export type EventView = Event & {
  categories: CategoryView[];
  remaining: number;
  fromPricePaise: number | null;
  bookable: boolean;
  bookingState: "open" | "not_open" | "closed" | "sold_out" | "past" | "draft";
  /** Admin setting: reveal live seat counts publicly. */
  showSpots: boolean;
};

export function bookingState(e: Event, remaining: number, now = new Date()): EventView["bookingState"] {
  if (e.status === "draft") return "draft";
  if (e.status === "completed" || e.startsAt < now) return "past";
  if (e.status === "closed") return "closed";
  if (e.bookingOpensAt && e.bookingOpensAt > now) return "not_open";
  if (e.bookingClosesAt && e.bookingClosesAt < now) return "closed";
  if (remaining <= 0) return "sold_out";
  return "open";
}

function toView(e: Event, cats: RunCategory[], showSpots = false): EventView {
  const eventRemaining = Math.max(0, e.capacity - e.seatsHeld - e.seatsSold);
  const categories = cats
    .filter((c) => c.active)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((c) => ({ ...c, remaining: Math.max(0, Math.min(c.capacity - c.seatsHeld - c.seatsSold, eventRemaining)) }));
  const prices = categories.map((c) => c.pricePaise);
  const state = bookingState(e, eventRemaining);
  return {
    ...e,
    categories,
    remaining: eventRemaining,
    fromPricePaise: prices.length ? Math.min(...prices) : null,
    bookable: state === "open",
    bookingState: state,
    showSpots,
  };
}

async function withCategories(evs: Event[]): Promise<EventView[]> {
  if (!evs.length) return [];
  const db = await getDb();
  const cats = await db.select().from(s.runCategories).where(inArray(s.runCategories.eventId, evs.map((e) => e.id)));
  const { showSpotsLeft } = await getSettings();
  return evs.map((e) => toView(e, cats.filter((c) => c.eventId === e.id), showSpotsLeft));
}

export async function listUpcomingEvents(): Promise<EventView[]> {
  const db = await getDb();
  await releaseExpiredHolds();
  const evs = await db
    .select()
    .from(s.events)
    .where(and(inArray(s.events.status, ["published", "closed"]), gte(s.events.startsAt, new Date())))
    .orderBy(asc(s.events.startsAt));
  return withCategories(evs);
}

export async function listPastEvents(limit = 12): Promise<EventView[]> {
  const db = await getDb();
  const evs = await db
    .select()
    .from(s.events)
    .where(and(inArray(s.events.status, ["published", "closed", "completed"]), lt(s.events.startsAt, new Date())))
    .orderBy(desc(s.events.startsAt))
    .limit(limit);
  return withCategories(evs);
}

export async function getPublicEventBySlug(slug: string): Promise<EventView | null> {
  const db = await getDb();
  const [e] = await db.select().from(s.events).where(eq(s.events.slug, slug));
  if (!e || e.status === "draft") return null;
  await releaseExpiredHolds(e.id);
  const [fresh] = await db.select().from(s.events).where(eq(s.events.id, e.id));
  const [view] = await withCategories([fresh]);
  return view;
}

export async function getEventById(id: string): Promise<EventView | null> {
  const db = await getDb();
  const [e] = await db.select().from(s.events).where(eq(s.events.id, id));
  if (!e) return null;
  const [view] = await withCategories([e]);
  return view;
}

export async function getFormFields(eventId: string, version: number): Promise<FormField[]> {
  const db = await getDb();
  const [row] = await db
    .select({ fields: s.eventFormSchemas.fields })
    .from(s.eventFormSchemas)
    .where(and(eq(s.eventFormSchemas.eventId, eventId), eq(s.eventFormSchemas.version, version)));
  return row?.fields ?? DEFAULT_FORM_FIELDS;
}

export async function countPublishedEvents() {
  const db = await getDb();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.events).where(eq(s.events.status, "published"));
  return n;
}
