import "server-only";
import { and, asc, eq, gte, ilike, inArray, isNotNull, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as s } from "./db";
import type { BookingStatus } from "./db/schema";
import { env } from "./env";
import { AuthError, canScanEvent, requireRole } from "./auth/session";
import type { SessionPayload } from "./auth/jwt";
import { limitByIp } from "./rate-limit";
import { signQrToken, verifyQrToken } from "./qr-token";
import { audit } from "./services/audit";

/* ───────────────────────── types (shared with the client) ───────────────────────── */

export type ScanEvent = { id: string; title: string; startsAt: string; venueName: string; status: string };

export type ScanAttendee = {
  id: string;
  fullName: string;
  categoryName: string;
  checkedInAt: string | null;
  checkedInBy: string | null;
};

export type VerifyResponse = {
  result: "valid" | "already" | "invalid";
  reasonCode?: "format" | "signature" | "not_found" | "wrong_event" | "status";
  reason?: string;
  booking?: { id: string; code: string; leadName?: string; quantity: number; status: BookingStatus; eventTitle: string };
  attendees: ScanAttendee[];
};

export type CheckinResponse = { checkedIn: number; booking: { id: string; code: string; leadName: string; quantity: number }; attendees: ScanAttendee[] };

export type SearchResult = {
  code: string;
  token: string;
  leadName: string;
  quantity: number;
  matches: { fullName: string; categoryName: string; checkedIn: boolean }[];
};

export type StatsResponse = { checkedIn: number; total: number };

/* ───────────────────────── events ───────────────────────── */

const DAY = 86_400_000;

/** Events offered on the PIN tab: published/closed, with a PIN set, from 2 days ago onwards. */
export async function listPinEvents() {
  const db = await getDb();
  return db
    .select({ id: s.events.id, title: s.events.title, startsAt: s.events.startsAt, venueName: s.events.venueName, status: s.events.status, scannerPinHash: s.events.scannerPinHash })
    .from(s.events)
    .where(and(inArray(s.events.status, ["published", "closed"]), or(isNotNull(s.events.scannerPinHash), sql`exists (select 1 from scanner_pins sp where sp.event_id = ${s.events.id} and sp.active)`), gte(s.events.startsAt, new Date(Date.now() - 2 * DAY))))
    .orderBy(asc(s.events.startsAt));
}

/** Events this session may scan, nearest to "now" first. */
export async function listScannableEvents(session: SessionPayload): Promise<ScanEvent[]> {
  const db = await getDb();
  const cols = { id: s.events.id, title: s.events.title, startsAt: s.events.startsAt, venueName: s.events.venueName, status: s.events.status };
  let rows: { id: string; title: string; startsAt: Date; venueName: string; status: string }[];
  if (session.role === "admin") {
    rows = await db.select(cols).from(s.events).where(ne(s.events.status, "draft"));
  } else if (session.eventId) {
    rows = await db.select(cols).from(s.events).where(eq(s.events.id, session.eventId));
  } else {
    rows = await db
      .select(cols)
      .from(s.events)
      .innerJoin(s.volunteerAssignments, eq(s.volunteerAssignments.eventId, s.events.id))
      .where(and(eq(s.volunteerAssignments.profileId, session.sub), ne(s.events.status, "draft")));
  }
  const now = Date.now();
  // upcoming/today first (by closeness), then past events (most recent first)
  const score = (d: Date) => (d.getTime() >= now - DAY / 2 ? Math.abs(d.getTime() - now) : 1e15 + (now - d.getTime()));
  return rows
    .sort((a, b) => score(a.startsAt) - score(b.startsAt))
    .map((r) => ({ ...r, startsAt: r.startsAt.toISOString() }));
}

/* ───────────────────────── API guard ───────────────────────── */

export function json(body: unknown, status = 200, headers?: Record<string, string>) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

/** requireRole → (body ok) → rate limit → canScanEvent. Returns the session or an error Response. */
export async function guardScan(eventId: string | null | undefined): Promise<{ session: SessionPayload } | { res: Response }> {
  let session: SessionPayload;
  try {
    session = await requireRole("volunteer");
  } catch (e) {
    if (e instanceof AuthError) return { res: json({ error: e.status === 401 ? "Please sign in again." : "Not allowed." }, e.status) };
    throw e;
  }
  const rl = await limitByIp("scan", 120, 60_000);
  if (!rl.ok) return { res: json({ error: "Slow down a little and try again." }, 429, { "Retry-After": String(rl.retryAfterS) }) };
  const id = z.uuid().safeParse(eventId);
  if (!id.success) return { res: json({ error: "Pick an event first." }, 400) };
  if (!(await canScanEvent(session, id.data))) return { res: json({ error: "You're not assigned to scan this event." }, 403) };
  return { session };
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

/* ───────────────────────── verify ───────────────────────── */

const STATUS_REASON: Record<BookingStatus, string> = {
  pending: "Payment was never completed (pending).",
  paid: "Payment is under review, not confirmed yet.",
  confirmed: "",
  failed: "Payment failed. This booking was never confirmed.",
  expired: "The hold expired before payment. Not a valid ticket.",
  refunded: "This booking was refunded.",
  cancelled: "This booking was cancelled.",
};

async function attendeesWithCheckins(bookingId: string): Promise<ScanAttendee[]> {
  const db = await getDb();
  const rows = await db
    .select({ id: s.attendees.id, fullName: s.attendees.fullName, categoryName: s.runCategories.name, at: s.checkins.at, by: s.checkins.byLabel })
    .from(s.attendees)
    .innerJoin(s.runCategories, eq(s.runCategories.id, s.attendees.categoryId))
    .leftJoin(s.checkins, eq(s.checkins.attendeeId, s.attendees.id))
    .where(eq(s.attendees.bookingId, bookingId))
    .orderBy(asc(s.attendees.position));
  return rows.map((r) => ({ id: r.id, fullName: r.fullName, categoryName: r.categoryName, checkedInAt: r.at ? r.at.toISOString() : null, checkedInBy: r.by ?? null }));
}

export async function verifyScan(token: string, eventId: string): Promise<VerifyResponse> {
  // Signature first: forged / foreign QR codes never reach the database.
  const parsed = verifyQrToken(token, env.qrSecret);
  if (!parsed.ok) {
    return parsed.reason === "FORMAT"
      ? { result: "invalid", reasonCode: "format", reason: "This isn't a Chal Dod ticket QR.", attendees: [] }
      : { result: "invalid", reasonCode: "signature", reason: "This QR failed the security check. It may be fake or edited.", attendees: [] };
  }
  const db = await getDb();
  const [b] = await db
    .select({ id: s.bookings.id, code: s.bookings.code, eventId: s.bookings.eventId, status: s.bookings.status, quantity: s.bookings.quantity, leadName: s.bookings.contactName, eventTitle: s.events.title })
    .from(s.bookings)
    .innerJoin(s.events, eq(s.events.id, s.bookings.eventId))
    .where(eq(s.bookings.code, parsed.bookingCode));
  if (!b) return { result: "invalid", reasonCode: "not_found", reason: "No booking matches this QR.", attendees: [] };

  if (b.eventId !== eventId) {
    return {
      result: "invalid",
      reasonCode: "wrong_event",
      reason: `This ticket is for ${b.eventTitle}.`,
      booking: { id: b.id, code: b.code, quantity: b.quantity, status: b.status, eventTitle: b.eventTitle },
      attendees: [],
    };
  }
  const booking = { id: b.id, code: b.code, leadName: b.leadName, quantity: b.quantity, status: b.status, eventTitle: b.eventTitle };
  if (b.status !== "confirmed") return { result: "invalid", reasonCode: "status", reason: STATUS_REASON[b.status], booking, attendees: [] };

  const attendees = await attendeesWithCheckins(b.id);
  const remaining = attendees.filter((a) => !a.checkedInAt).length;
  return { result: remaining === 0 ? "already" : "valid", booking, attendees };
}

/* ───────────────────────── check in ───────────────────────── */

export class ScanError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function checkInAttendees(session: SessionPayload, bookingId: string, eventId: string, attendeeIds: string[]): Promise<CheckinResponse> {
  const db = await getDb();
  const isPin = session.sub.startsWith("pin:");
  const out = await db.transaction(async (tx) => {
    const [b] = await tx
      .select({ id: s.bookings.id, code: s.bookings.code, eventId: s.bookings.eventId, status: s.bookings.status, leadName: s.bookings.contactName, quantity: s.bookings.quantity })
      .from(s.bookings)
      .where(eq(s.bookings.id, bookingId))
      .for("update");
    if (!b || b.eventId !== eventId) throw new ScanError(404, "Booking not found for this event.");
    if (b.status !== "confirmed") throw new ScanError(409, STATUS_REASON[b.status] || "Booking is not confirmed.");
    const own = await tx
      .select({ id: s.attendees.id })
      .from(s.attendees)
      .where(and(eq(s.attendees.bookingId, b.id), inArray(s.attendees.id, attendeeIds)));
    if (!own.length) throw new ScanError(400, "None of those runners belong to this booking.");
    const inserted = await tx
      .insert(s.checkins)
      .values(own.map((a) => ({ bookingId: b.id, attendeeId: a.id, eventId: b.eventId, byLabel: session.name || "Volunteer", byProfileId: isPin ? null : session.sub })))
      .onConflictDoNothing({ target: s.checkins.attendeeId })
      .returning({ id: s.checkins.id });
    if (inserted.length) {
      await audit(tx, { entity: "booking", entityId: b.id, action: "checkin", actor: `${isPin ? "pin" : session.role}:${session.name}`, meta: { count: inserted.length, attendeeIds: own.map((a) => a.id) } });
    }
    return { b, checkedIn: inserted.length };
  });
  return {
    checkedIn: out.checkedIn,
    booking: { id: out.b.id, code: out.b.code, leadName: out.b.leadName, quantity: out.b.quantity },
    attendees: await attendeesWithCheckins(out.b.id),
  };
}

/* ───────────────────────── search + stats ───────────────────────── */

function escapeLike(q: string) {
  return q.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export async function searchAttendees(eventId: string, q: string): Promise<SearchResult[]> {
  const db = await getDb();
  const pattern = `%${escapeLike(q.trim())}%`;
  const rows = await db
    .select({
      bookingId: s.bookings.id,
      code: s.bookings.code,
      leadName: s.bookings.contactName,
      quantity: s.bookings.quantity,
      fullName: s.attendees.fullName,
      categoryName: s.runCategories.name,
      checkinId: s.checkins.id,
    })
    .from(s.attendees)
    .innerJoin(s.bookings, eq(s.bookings.id, s.attendees.bookingId))
    .innerJoin(s.runCategories, eq(s.runCategories.id, s.attendees.categoryId))
    .leftJoin(s.checkins, eq(s.checkins.attendeeId, s.attendees.id))
    .where(and(eq(s.bookings.eventId, eventId), eq(s.bookings.status, "confirmed"), or(ilike(s.attendees.fullName, pattern), ilike(s.bookings.code, pattern))))
    .orderBy(asc(s.attendees.fullName))
    .limit(20);
  const byCode = new Map<string, SearchResult>();
  for (const r of rows) {
    let g = byCode.get(r.code);
    if (!g) {
      g = { code: r.code, token: signQrToken(r.code, env.qrSecret), leadName: r.leadName, quantity: r.quantity, matches: [] };
      byCode.set(r.code, g);
    }
    g.matches.push({ fullName: r.fullName, categoryName: r.categoryName, checkedIn: !!r.checkinId });
  }
  return [...byCode.values()];
}

export async function eventStats(eventId: string): Promise<StatsResponse> {
  const db = await getDb();
  const [total] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(s.attendees)
    .innerJoin(s.bookings, eq(s.bookings.id, s.attendees.bookingId))
    .where(and(eq(s.bookings.eventId, eventId), eq(s.bookings.status, "confirmed")));
  const [checked] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(s.checkins)
    .innerJoin(s.bookings, eq(s.bookings.id, s.checkins.bookingId))
    .where(and(eq(s.checkins.eventId, eventId), eq(s.bookings.status, "confirmed")));
  return { checkedIn: checked?.n ?? 0, total: total?.n ?? 0 };
}
