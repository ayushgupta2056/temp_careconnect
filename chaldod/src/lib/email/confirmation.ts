import "server-only";
import { and, desc, eq, gte, inArray, isNull, notExists, sql } from "drizzle-orm";
import { createElement } from "react";
import { getDb, schema as s } from "../db";
import { env } from "../env";
import { formatINR } from "../money";
import { qrPngBuffer } from "../qr";
import { signQrToken } from "../qr-token";
import { getBookingByCode, type BookingDetail } from "../services/bookings";
import { getSettings } from "../services/settings";
import { mapsLink, ticketLinks, venueLine } from "../tickets";
import { formatEventDate, formatEventTime } from "../utils";
import { deliver, insertOutbox, MAX_ATTEMPTS, type EnqueueInput, type OutboxAttachment } from "./outbox";

/**
 * CONTRACT (implemented by the email/QR module):
 *  - sendConfirmationEmail(bookingId): idempotent; queues + sends the confirmation once per booking.
 *  - resendConfirmation(bookingId): admin action; always queues a fresh send.
 */

const INSTAGRAM_URL = "https://www.instagram.com/chal.dod/";
const WHAT_TO_BRING = [
  "This QR code: on your phone or printed. One QR checks in your whole group.",
  "Comfy running shoes and a water bottle.",
  "A photo ID for every runner in your group.",
  "Get there 30 minutes before flag-off for check-in and warm-up.",
];

async function loadDetail(bookingId: string): Promise<BookingDetail | null> {
  const db = await getDb();
  const [b] = await db.select({ code: s.bookings.code }).from(s.bookings).where(eq(s.bookings.id, bookingId));
  return b ? getBookingByCode(b.code) : null;
}

/** Renders subject/html/text/attachments for a confirmed booking. */
export async function buildConfirmationEmail(d: BookingDetail, kind: "confirmation" | "confirmation_resend"): Promise<EnqueueInput> {
  const { booking, event, attendees } = d;
  const links = ticketLinks(booking.code);
  const [{ render }, { ConfirmationEmail }, settings, qrPng] = await Promise.all([
    import("@react-email/render"),
    import("./templates/confirmation"),
    getSettings().catch(() => null),
    qrPngBuffer(signQrToken(booking.code, env.qrSecret), 600),
  ]);
  const supportEmail = settings?.supportEmail || env.supportEmail;
  const dateLine = formatEventDate(event.startsAt, { year: "numeric" });
  const timeLine = `${formatEventTime(event.startsAt)} IST`;
  const venue = venueLine(event);
  const maps = mapsLink(event);
  const total = formatINR(booking.totalPaise);

  const html = await render(
    createElement(ConfirmationEmail, {
      leadName: booking.contactName,
      eventTitle: event.title,
      dateLine,
      timeLine,
      venue,
      mapsUrl: maps,
      attendees: attendees.map((a) => ({ name: a.fullName, category: a.categoryName })),
      code: booking.code,
      totalPaid: total,
      ticketUrl: links.page,
      calendarUrl: links.calendar,
      qrSrc: "cid:qr",
      qrFallbackUrl: links.qrPng,
      whatToBring: WHAT_TO_BRING,
      supportEmail,
      instagramUrl: INSTAGRAM_URL,
    }),
  );

  const text = [
    `YOU'RE IN! ${event.title}`,
    "",
    `Hey ${booking.contactName.split(" ")[0]}, your ${attendees.length === 1 ? "spot is" : `${attendees.length} spots are`} confirmed.`,
    "",
    `Booking ID: ${booking.code}`,
    `Date: ${dateLine}, ${timeLine}`,
    `Venue: ${venue}`,
    `Map: ${maps}`,
    "",
    "Runners:",
    ...attendees.map((a) => `  - ${a.fullName} (${a.categoryName})`),
    "",
    `Total paid: ${total}`,
    "",
    `Your ticket + QR: ${links.page}`,
    `QR image: ${links.qrPng}`,
    `Add to calendar: ${links.calendar}`,
    "",
    "What to bring:",
    ...WHAT_TO_BRING.map((w) => `  - ${w}`),
    "",
    `Questions? ${supportEmail}`,
    `Instagram: @chal.dod ${INSTAGRAM_URL}`,
  ].join("\n");

  const qrB64 = qrPng.toString("base64");
  let ticketB64 = qrB64;
  try {
    // The downloadable attachment is the full race-bib ticket; fall back to the bare QR.
    const { renderTicketImage } = await import("../ticket-image");
    const img = await renderTicketImage(d);
    ticketB64 = Buffer.from(await img.arrayBuffer()).toString("base64");
  } catch (e) {
    console.warn("[email] bib render failed, attaching QR only", e);
  }
  const attachments: OutboxAttachment[] = [
    { filename: "qr.png", contentBase64: qrB64, contentType: "image/png", contentId: "qr" },
    { filename: `chaldod-ticket-${booking.code}.png`, contentBase64: ticketB64, contentType: "image/png" },
  ];

  return {
    bookingId: booking.id,
    kind,
    to: booking.contactEmail,
    subject: `You're in! ${event.title} · ${booking.code}`,
    html,
    text,
    attachments,
  };
}

/**
 * Idempotent: sends at most one confirmation per booking. If an earlier attempt
 * failed but still has retries left, it is retried now instead of queuing another.
 * Never throws (called from the post-confirm hook).
 */
export async function sendConfirmationEmail(bookingId: string): Promise<void> {
  try {
    const d = await loadDetail(bookingId);
    if (!d || d.booking.status !== "confirmed") return;
    const db = await getDb();

    const existing = await db
      .select({ id: s.emailOutbox.id, status: s.emailOutbox.status, attempts: s.emailOutbox.attempts })
      .from(s.emailOutbox)
      .where(and(eq(s.emailOutbox.bookingId, bookingId), eq(s.emailOutbox.kind, "confirmation")))
      .orderBy(desc(s.emailOutbox.createdAt));
    if (existing.some((r) => ["sent", "captured", "queued"].includes(r.status))) return;
    const retryable = existing.find((r) => r.status === "failed" && r.attempts < MAX_ATTEMPTS);
    if (retryable) {
      await deliver(retryable.id);
      return;
    }

    const email = await buildConfirmationEmail(d, "confirmation");
    // Serialise on the booking row so two concurrent callers can't both insert.
    const id = await db.transaction(async (tx) => {
      await tx.select({ id: s.bookings.id }).from(s.bookings).where(eq(s.bookings.id, bookingId)).for("update");
      const [dupe] = await tx
        .select({ id: s.emailOutbox.id })
        .from(s.emailOutbox)
        .where(and(eq(s.emailOutbox.bookingId, bookingId), eq(s.emailOutbox.kind, "confirmation"), inArray(s.emailOutbox.status, ["sent", "captured", "queued"])));
      if (dupe) return null;
      return insertOutbox(tx, email);
    });
    if (id) await deliver(id);
  } catch (e) {
    console.error("[email] sendConfirmationEmail failed (cron sweep will retry)", bookingId, e);
  }
}

/** Admin action: always queues a fresh copy. Throws if the booking is not confirmed. */
export async function resendConfirmation(bookingId: string): Promise<void> {
  const d = await loadDetail(bookingId);
  if (!d) throw new Error("Booking not found");
  if (d.booking.status !== "confirmed") throw new Error("Only confirmed bookings can be emailed a ticket");
  const email = await buildConfirmationEmail(d, "confirmation_resend");
  const db = await getDb();
  const id = await insertOutbox(db, email);
  await deliver(id);
}

/**
 * Safety net for the cron tick: confirmed bookings (last 14 days) that never got a
 * confirmation row at all, e.g. because rendering crashed before it was queued.
 */
export async function sweepMissingConfirmations(limit = 10): Promise<number> {
  const db = await getDb();
  const rows = await db
    .select({ id: s.bookings.id })
    .from(s.bookings)
    .where(
      and(
        eq(s.bookings.status, "confirmed"),
        isNull(s.bookings.emailSentAt),
        gte(s.bookings.confirmedAt, new Date(Date.now() - 14 * 86_400_000)),
        notExists(
          db
            .select({ one: sql`1` })
            .from(s.emailOutbox)
            .where(and(eq(s.emailOutbox.bookingId, s.bookings.id), inArray(s.emailOutbox.kind, ["confirmation", "confirmation_resend"]))),
        ),
      ),
    )
    .limit(limit);
  for (const r of rows) await sendConfirmationEmail(r.id);
  return rows.length;
}
