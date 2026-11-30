import "server-only";
import { and, asc, desc, eq, ilike, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as s } from "@/lib/db";

export const BOOKING_STATUSES = ["pending", "paid", "confirmed", "failed", "expired", "refunded", "cancelled"] as const;

export const attendeeFilterSchema = z.object({
  q: z.string().trim().max(100).catch(""),
  eventId: z.union([z.uuid(), z.literal("")]).catch(""),
  categoryId: z.union([z.uuid(), z.literal("")]).catch(""),
  status: z.enum([...BOOKING_STATUSES, "all"]).catch("confirmed"),
  checkedIn: z.enum(["", "yes", "no"]).catch(""),
  page: z.coerce.number().int().min(1).max(100_000).catch(1),
});
export type AttendeeFilters = z.infer<typeof attendeeFilterSchema>;

export function parseAttendeeFilters(sp: Record<string, string | string[] | undefined>): AttendeeFilters {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]) ?? undefined;
  return attendeeFilterSchema.parse({
    q: one("q") ?? "",
    eventId: one("eventId") ?? "",
    categoryId: one("categoryId") ?? "",
    status: one("status") ?? "confirmed",
    checkedIn: one("checkedIn") ?? "",
    page: one("page") ?? 1,
  });
}

function escapeLike(q: string) {
  return q.replace(/[\\%_]/g, (m) => `\\${m}`);
}

function where(f: AttendeeFilters): SQL | undefined {
  const conds: (SQL | undefined)[] = [];
  if (f.eventId) conds.push(eq(s.bookings.eventId, f.eventId));
  if (f.categoryId) conds.push(eq(s.attendees.categoryId, f.categoryId));
  if (f.status !== "all") conds.push(eq(s.bookings.status, f.status));
  if (f.checkedIn === "yes") conds.push(isNotNull(s.checkins.id));
  if (f.checkedIn === "no") conds.push(isNull(s.checkins.id));
  if (f.q) {
    const like = `%${escapeLike(f.q.replace(/^@/, ""))}%`;
    conds.push(
      or(
        ilike(s.attendees.fullName, like),
        ilike(s.bookings.contactEmail, like),
        ilike(s.bookings.contactPhone, like),
        ilike(s.attendees.instagram, like),
        ilike(s.bookings.code, like),
      ),
    );
  }
  return and(...conds);
}

function base() {
  return {
    attendeeId: s.attendees.id,
    position: s.attendees.position,
    fullName: s.attendees.fullName,
    age: s.attendees.age,
    instagram: s.attendees.instagram,
    answers: s.attendees.answers,
    categoryId: s.attendees.categoryId,
    categoryName: s.runCategories.name,
    bookingId: s.bookings.id,
    code: s.bookings.code,
    status: s.bookings.status,
    email: s.bookings.contactEmail,
    phone: s.bookings.contactPhone,
    totalPaise: s.bookings.totalPaise,
    formVersion: s.bookings.formVersion,
    bookedAt: s.bookings.createdAt,
    eventId: s.events.id,
    eventTitle: s.events.title,
    checkedInAt: s.checkins.at,
    checkedInBy: s.checkins.byLabel,
  };
}

export const PAGE_SIZE = 50;

export async function queryAttendees(f: AttendeeFilters, opts: { all?: boolean } = {}) {
  const db = await getDb();
  const q = db
    .select(base())
    .from(s.attendees)
    .innerJoin(s.bookings, eq(s.bookings.id, s.attendees.bookingId))
    .innerJoin(s.events, eq(s.events.id, s.bookings.eventId))
    .innerJoin(s.runCategories, eq(s.runCategories.id, s.attendees.categoryId))
    .leftJoin(s.checkins, eq(s.checkins.attendeeId, s.attendees.id))
    .where(where(f))
    .orderBy(desc(s.bookings.createdAt), asc(s.attendees.position));
  if (opts.all) return { rows: await q.limit(50_000), total: -1 };
  const [rows, [{ n }]] = await Promise.all([
    q.limit(PAGE_SIZE).offset((f.page - 1) * PAGE_SIZE),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(s.attendees)
      .innerJoin(s.bookings, eq(s.bookings.id, s.attendees.bookingId))
      .leftJoin(s.checkins, eq(s.checkins.attendeeId, s.attendees.id))
      .where(where(f)),
  ]);
  return { rows, total: n };
}
export type AttendeeRow = Awaited<ReturnType<typeof queryAttendees>>["rows"][number];
