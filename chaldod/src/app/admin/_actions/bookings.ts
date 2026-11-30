"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, schema as s, type Tx } from "@/lib/db";
import { requireRole } from "@/lib/auth/session";
import { audit } from "@/lib/services/audit";
import { releaseSold } from "@/lib/services/bookings";
import { resendConfirmation } from "@/lib/email/confirmation";
import type { ActionResult } from "../_lib/types";
import { actorOf } from "../_lib/server";

const uuid = z.uuid();

async function countsByCategory(tx: Tx, bookingId: string) {
  const rows = await tx
    .select({ categoryId: s.attendees.categoryId, n: sql<number>`count(*)::int` })
    .from(s.attendees)
    .where(eq(s.attendees.bookingId, bookingId))
    .groupBy(s.attendees.categoryId);
  return new Map(rows.map((r) => [r.categoryId, r.n]));
}

/** Held seats go back on sale (mirror of releaseSold for seats_held). */
async function releaseHeldSeats(tx: Tx, eventId: string, counts: Map<string, number>) {
  let total = 0;
  for (const [catId, q] of counts) {
    total += q;
    await tx.update(s.runCategories).set({ seatsHeld: sql`greatest(${s.runCategories.seatsHeld} - ${q}, 0)` }).where(eq(s.runCategories.id, catId));
  }
  await tx.update(s.events).set({ seatsHeld: sql`greatest(${s.events.seatsHeld} - ${total}, 0)` }).where(eq(s.events.id, eventId));
}

function refresh(code: string) {
  revalidatePath(`/admin/bookings/${code}`);
  revalidatePath("/admin");
  revalidatePath("/admin/attendees");
}

export async function resendConfirmationAction(bookingId: string): Promise<ActionResult> {
  const session = await requireRole("admin");
  if (!uuid.safeParse(bookingId).success) return { ok: false, error: "Unknown booking." };
  const db = await getDb();
  const [b] = await db.select().from(s.bookings).where(eq(s.bookings.id, bookingId));
  if (!b) return { ok: false, error: "Booking not found." };
  if (b.status !== "confirmed") return { ok: false, error: "Only confirmed bookings have a confirmation email to resend." };
  try {
    await resendConfirmation(b.id);
  } catch (e) {
    console.error("[admin] resendConfirmation failed", e);
    return { ok: false, error: "Couldn't queue the email. Check the Email outbox." };
  }
  await audit(db, { entity: "booking", entityId: b.id, action: "email_resent", actor: actorOf(session), meta: { to: b.contactEmail } });
  refresh(b.code);
  revalidatePath("/admin/outbox");
  return { ok: true, message: `Confirmation re-sent to ${b.contactEmail}` };
}

export async function markRefunded(bookingId: string, note?: string): Promise<ActionResult> {
  const session = await requireRole("admin");
  const p = z.object({ id: uuid, note: z.string().trim().max(500).optional() }).safeParse({ id: bookingId, note });
  if (!p.success) return { ok: false, error: "Invalid request." };
  const db = await getDb();
  const res = await db.transaction(async (tx): Promise<ActionResult & { code?: string }> => {
    const [b] = await tx.select().from(s.bookings).where(eq(s.bookings.id, bookingId)).for("update");
    if (!b) return { ok: false, error: "Booking not found." };
    if (b.status !== "confirmed" && b.status !== "paid") return { ok: false, error: `A ${b.status} booking can't be marked refunded. Only confirmed or paid bookings can.` };
    const counts = await countsByCategory(tx, b.id);
    let released: "sold" | "held" | "none" = "none";
    if (b.status === "confirmed") {
      await releaseSold(tx, b.eventId, counts);
      released = "sold";
    } else if (!b.holdReleased) {
      // "paid" (e.g. amount mismatch under review) still holds its seats
      await releaseHeldSeats(tx, b.eventId, counts);
      released = "held";
    }
    await tx.update(s.bookings).set({ status: "refunded", holdReleased: true, updatedAt: new Date() }).where(eq(s.bookings.id, b.id));
    await audit(tx, {
      entity: "booking",
      entityId: b.id,
      action: "status",
      from: b.status,
      to: "refunded",
      actor: actorOf(session),
      meta: { seatsReleased: released, seats: b.quantity, note: p.data.note || undefined, moneyRefund: "manual via Razorpay dashboard" },
    });
    return { ok: true, message: "Marked refunded. Remember to issue the refund in the Razorpay dashboard.", code: b.code };
  });
  if (res.ok && res.code) refresh(res.code);
  return res.ok ? { ok: true, message: res.message } : res;
}

export async function cancelBooking(bookingId: string): Promise<ActionResult> {
  const session = await requireRole("admin");
  if (!uuid.safeParse(bookingId).success) return { ok: false, error: "Unknown booking." };
  const db = await getDb();
  const res = await db.transaction(async (tx): Promise<ActionResult & { code?: string }> => {
    const [b] = await tx.select().from(s.bookings).where(eq(s.bookings.id, bookingId)).for("update");
    if (!b) return { ok: false, error: "Booking not found." };
    if (b.status !== "pending" && b.status !== "failed") return { ok: false, error: `Only pending or failed bookings can be cancelled (this one is ${b.status}).` };
    const releasedHold = !b.holdReleased;
    if (releasedHold) await releaseHeldSeats(tx, b.eventId, await countsByCategory(tx, b.id));
    await tx.update(s.bookings).set({ status: "cancelled", holdReleased: true, updatedAt: new Date() }).where(eq(s.bookings.id, b.id));
    await audit(tx, { entity: "booking", entityId: b.id, action: "status", from: b.status, to: "cancelled", actor: actorOf(session), meta: { holdReleased: releasedHold } });
    return { ok: true, message: releasedHold ? "Booking cancelled and its seats released." : "Booking cancelled.", code: b.code };
  });
  if (res.ok && res.code) refresh(res.code);
  return res.ok ? { ok: true, message: res.message } : res;
}

export async function clearReviewFlag(bookingId: string): Promise<ActionResult> {
  const session = await requireRole("admin");
  if (!uuid.safeParse(bookingId).success) return { ok: false, error: "Unknown booking." };
  const db = await getDb();
  const [b] = await db.select().from(s.bookings).where(eq(s.bookings.id, bookingId));
  if (!b) return { ok: false, error: "Booking not found." };
  if (!b.reviewReason) return { ok: true, message: "Nothing to clear." };
  await db.update(s.bookings).set({ reviewReason: null, updatedAt: new Date() }).where(eq(s.bookings.id, b.id));
  await audit(db, { entity: "booking", entityId: b.id, action: "review_cleared", actor: actorOf(session), meta: { reason: b.reviewReason } });
  refresh(b.code);
  return { ok: true, message: "Review flag cleared" };
}
