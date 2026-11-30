import "server-only";
import { and, desc, eq, gt, inArray, isNotNull, sql } from "drizzle-orm";
import { getDb, schema as s } from "@/lib/db";
import { releaseExpiredHolds } from "@/lib/services/bookings";

export type DashboardStats = {
  generatedAt: string;
  totals: { bookings: number; attendees: number; grossPaise: number; feesPaise: number; netPaise: number; checkedIn: number };
  holds: { bookings: number; seats: number };
  events: {
    id: string;
    title: string;
    status: string;
    startsAt: string;
    capacity: number;
    sold: number;
    held: number;
    bookings: number;
    grossPaise: number;
    categories: { id: string; name: string; capacity: number; sold: number; held: number; revenuePaise: number; active: boolean }[];
  }[];
  recent: { code: string; lead: string; event: string; quantity: number; totalPaise: number; status: string; createdAt: string; review: boolean }[];
  review: { code: string; lead: string; event: string; reason: string; status: string; updatedAt: string }[];
};

export async function getDashboardStats(): Promise<DashboardStats> {
  const db = await getDb();
  await releaseExpiredHolds().catch(() => 0);
  const confirmed = eq(s.bookings.status, "confirmed");

  const [totals] = await db
    .select({
      bookings: sql<number>`count(*)::int`,
      attendees: sql<number>`coalesce(sum(${s.bookings.quantity}), 0)::int`,
      gross: sql<number>`coalesce(sum(${s.bookings.totalPaise}), 0)::bigint`,
      fees: sql<number>`coalesce(sum(${s.bookings.estimatedGatewayCostPaise}), 0)::bigint`,
    })
    .from(s.bookings)
    .where(confirmed);

  const [checked] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(s.checkins)
    .innerJoin(s.bookings, eq(s.bookings.id, s.checkins.bookingId))
    .where(confirmed);

  const [holds] = await db
    .select({ bookings: sql<number>`count(*)::int`, seats: sql<number>`coalesce(sum(${s.bookings.quantity}), 0)::int` })
    .from(s.bookings)
    .where(and(inArray(s.bookings.status, ["pending", "failed"]), eq(s.bookings.holdReleased, false), gt(s.bookings.holdExpiresAt, new Date())));

  const evs = await db
    .select()
    .from(s.events)
    .where(inArray(s.events.status, ["published", "closed", "completed", "draft"]))
    .orderBy(desc(s.events.startsAt));
  const cats = evs.length ? await db.select().from(s.runCategories).where(inArray(s.runCategories.eventId, evs.map((e) => e.id))) : [];

  const byEvent = await db
    .select({
      eventId: s.bookings.eventId,
      bookings: sql<number>`count(*)::int`,
      attendees: sql<number>`coalesce(sum(${s.bookings.quantity}), 0)::int`,
      gross: sql<number>`coalesce(sum(${s.bookings.totalPaise}), 0)::bigint`,
    })
    .from(s.bookings)
    .where(confirmed)
    .groupBy(s.bookings.eventId);

  const soldByCat = await db
    .select({ categoryId: s.attendees.categoryId, n: sql<number>`count(*)::int` })
    .from(s.attendees)
    .innerJoin(s.bookings, eq(s.bookings.id, s.attendees.bookingId))
    .where(confirmed)
    .groupBy(s.attendees.categoryId);

  // Ticket revenue per category comes from the price snapshot taken at booking time.
  const revRows = (await db.execute(sql`
    select l->>'categoryId' as category_id, coalesce(sum((l->>'lineTotalPaise')::bigint), 0)::bigint as revenue
    from ${s.bookings}, jsonb_array_elements(${s.bookings.pricing}->'lines') as l
    where ${s.bookings.status} = 'confirmed'
    group by 1
  `)) as unknown as { rows?: { category_id: string; revenue: string | number }[] } | { category_id: string; revenue: string | number }[];
  const revList = Array.isArray(revRows) ? revRows : (revRows.rows ?? []);
  const revenue = new Map(revList.map((r) => [r.category_id, Number(r.revenue)]));
  const sold = new Map(soldByCat.map((r) => [r.categoryId, r.n]));
  const evAgg = new Map(byEvent.map((r) => [r.eventId, r]));

  // Upcoming first (soonest), then most recent past events.
  const now = Date.now();
  const upcoming = evs.filter((e) => e.startsAt.getTime() >= now).sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const past = evs.filter((e) => e.startsAt.getTime() < now);
  const ordered = [...upcoming, ...past].filter((e) => e.status !== "draft" || evAgg.has(e.id)).slice(0, 12);

  const recentRows = await db
    .select({ b: s.bookings, title: s.events.title })
    .from(s.bookings)
    .innerJoin(s.events, eq(s.events.id, s.bookings.eventId))
    .orderBy(desc(s.bookings.createdAt))
    .limit(15);

  const reviewRows = await db
    .select({ b: s.bookings, title: s.events.title })
    .from(s.bookings)
    .innerJoin(s.events, eq(s.events.id, s.bookings.eventId))
    .where(isNotNull(s.bookings.reviewReason))
    .orderBy(desc(s.bookings.updatedAt))
    .limit(30);

  const gross = Number(totals?.gross ?? 0);
  const fees = Number(totals?.fees ?? 0);
  return {
    generatedAt: new Date().toISOString(),
    totals: { bookings: totals?.bookings ?? 0, attendees: totals?.attendees ?? 0, grossPaise: gross, feesPaise: fees, netPaise: gross - fees, checkedIn: checked?.n ?? 0 },
    holds: { bookings: holds?.bookings ?? 0, seats: holds?.seats ?? 0 },
    events: ordered.map((e) => {
      const agg = evAgg.get(e.id);
      return {
        id: e.id,
        title: e.title,
        status: e.status,
        startsAt: e.startsAt.toISOString(),
        capacity: e.capacity,
        sold: agg?.attendees ?? 0,
        held: e.seatsHeld,
        bookings: agg?.bookings ?? 0,
        grossPaise: Number(agg?.gross ?? 0),
        categories: cats
          .filter((c) => c.eventId === e.id)
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((c) => ({ id: c.id, name: c.name, capacity: c.capacity, sold: sold.get(c.id) ?? 0, held: c.seatsHeld, revenuePaise: revenue.get(c.id) ?? 0, active: c.active })),
      };
    }),
    recent: recentRows.map(({ b, title }) => ({
      code: b.code,
      lead: b.contactName,
      event: title,
      quantity: b.quantity,
      totalPaise: b.totalPaise,
      status: b.status,
      createdAt: b.createdAt.toISOString(),
      review: !!b.reviewReason,
    })),
    review: reviewRows.map(({ b, title }) => ({
      code: b.code,
      lead: b.contactName,
      event: title,
      reason: b.reviewReason ?? "",
      status: b.status,
      updatedAt: b.updatedAt.toISOString(),
    })),
  };
}
