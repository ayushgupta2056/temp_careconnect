import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema as s } from "./db";
import { env } from "./env";
import { BOOKING_CODE_RE } from "./crypto";
import { ticketAccessToken, verifyTicketAccessToken } from "./qr-token";
import { getBookingByCode, type BookingDetail } from "./services/bookings";

/** All links that belong to a ticket, signed with the ticket access token. */
export function ticketLinks(code: string, base = env.appUrl) {
  const t = ticketAccessToken(code, env.ticketSecret);
  const q = `?t=${encodeURIComponent(t)}`;
  return {
    token: t,
    page: `${base}/booking/${code}${q}`,
    qrPng: `${base}/api/tickets/${code}/qr.png${q}`,
    ticketPng: `${base}/api/tickets/${code}/ticket.png${q}`,
    calendar: `${base}/api/tickets/${code}/calendar.ics${q}`,
  };
}

/** Cheap check (no DB): is this a well-formed code with a valid access token? */
export function hasTicketAccess(code: string, token: string | null | undefined): boolean {
  if (!token || !BOOKING_CODE_RE.test(code)) return false;
  return verifyTicketAccessToken(code, token, env.ticketSecret);
}

/** Booking detail for a valid token, or null. Token is verified before the DB is touched. */
export async function loadTicket(code: string, token: string | null | undefined): Promise<BookingDetail | null> {
  if (!hasTicketAccess(code, token)) return null;
  return getBookingByCode(code);
}

/** Like loadTicket but only for confirmed bookings (ticket assets). */
export async function loadConfirmedTicket(code: string, token: string | null | undefined): Promise<BookingDetail | null> {
  const d = await loadTicket(code, token);
  return d && d.booking.status === "confirmed" ? d : null;
}

export type CheckinInfo = { at: Date; byLabel: string };

export async function checkinsForBooking(bookingId: string): Promise<Map<string, CheckinInfo>> {
  const db = await getDb();
  const rows = await db
    .select({ attendeeId: s.checkins.attendeeId, at: s.checkins.at, byLabel: s.checkins.byLabel })
    .from(s.checkins)
    .where(eq(s.checkins.bookingId, bookingId));
  return new Map(rows.map((r) => [r.attendeeId, { at: r.at, byLabel: r.byLabel }]));
}

/** Event end for calendars: endsAt, else start + 2h. */
export function eventEnd(e: { startsAt: Date; endsAt: Date | null }): Date {
  return e.endsAt && e.endsAt > e.startsAt ? e.endsAt : new Date(e.startsAt.getTime() + 2 * 3600_000);
}

export function venueLine(e: { venueName: string; venueAddress: string; city: string }): string {
  return [e.venueName, e.venueAddress].filter((x) => x && x.trim()).join(", ") || e.city || "Venue to be announced";
}

export function mapsLink(e: { mapsUrl: string | null; venueName: string; venueAddress: string; city: string }): string {
  if (e.mapsUrl && /^https?:\/\//i.test(e.mapsUrl)) return e.mapsUrl;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venueLine(e))}`;
}
