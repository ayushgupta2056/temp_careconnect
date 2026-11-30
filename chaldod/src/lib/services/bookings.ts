import "server-only";
import { createHash } from "node:crypto";
import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as s, type DB, type Tx } from "../db";
import type { Booking, BookingStatus } from "../db/schema";
import { env } from "../env";
import { generateBookingCode } from "../crypto";
import { attendeeValidator, contactValidator } from "../form-schema";
import { computePrice, quantityErrorMessage, validateQuantities } from "../pricing";
import { getPaymentProvider } from "../payments/provider";
import { verifyCheckoutSignature, verifyWebhookSignature } from "../payments/signatures";
import { toFeeSettings } from "../settings";
import { getSettings } from "./settings";
import { audit } from "./audit";
import { onBookingConfirmed } from "../email/hooks";

/* ───────────────────────── errors ───────────────────────── */

export class BookingError extends Error {
  constructor(
    public code: "NOT_FOUND" | "NOT_BOOKABLE" | "SOLD_OUT" | "INVALID" | "HOLD_EXPIRED" | "BAD_STATE" | "SIGNATURE" | "PROVIDER",
    message: string,
    public fieldErrors?: Record<string, string>,
  ) {
    super(message);
  }
}

/* ─────────────────────── seat accounting ─────────────────────── */

async function categoryCounts(db: DB | Tx, bookingId: string): Promise<Map<string, number>> {
  const rows = await db
    .select({ categoryId: s.attendees.categoryId, n: sql<number>`count(*)::int` })
    .from(s.attendees)
    .where(eq(s.attendees.bookingId, bookingId))
    .groupBy(s.attendees.categoryId);
  return new Map(rows.map((r) => [r.categoryId, r.n]));
}

/** Atomically add `q` held seats to a category + event. Returns false if it would exceed capacity. */
async function reserveHeld(tx: Tx, eventId: string, counts: Map<string, number>): Promise<string | null> {
  let total = 0;
  for (const [catId, q] of counts) {
    total += q;
    const r = await tx
      .update(s.runCategories)
      .set({ seatsHeld: sql`${s.runCategories.seatsHeld} + ${q}` })
      .where(
        and(
          eq(s.runCategories.id, catId),
          eq(s.runCategories.eventId, eventId),
          sql`${s.runCategories.seatsHeld} + ${s.runCategories.seatsSold} + ${q} <= ${s.runCategories.capacity}`,
        ),
      )
      .returning({ id: s.runCategories.id });
    if (!r.length) return catId;
  }
  const r = await tx
    .update(s.events)
    .set({ seatsHeld: sql`${s.events.seatsHeld} + ${total}` })
    .where(and(eq(s.events.id, eventId), sql`${s.events.seatsHeld} + ${s.events.seatsSold} + ${total} <= ${s.events.capacity}`))
    .returning({ id: s.events.id });
  return r.length ? null : "event";
}

async function releaseHeld(tx: Tx, eventId: string, counts: Map<string, number>) {
  let total = 0;
  for (const [catId, q] of counts) {
    total += q;
    await tx.update(s.runCategories).set({ seatsHeld: sql`greatest(${s.runCategories.seatsHeld} - ${q}, 0)` }).where(eq(s.runCategories.id, catId));
  }
  await tx.update(s.events).set({ seatsHeld: sql`greatest(${s.events.seatsHeld} - ${total}, 0)` }).where(eq(s.events.id, eventId));
}

async function moveHeldToSold(tx: Tx, eventId: string, counts: Map<string, number>) {
  let total = 0;
  for (const [catId, q] of counts) {
    total += q;
    await tx
      .update(s.runCategories)
      .set({ seatsHeld: sql`${s.runCategories.seatsHeld} - ${q}`, seatsSold: sql`${s.runCategories.seatsSold} + ${q}` })
      .where(eq(s.runCategories.id, catId));
  }
  await tx
    .update(s.events)
    .set({ seatsHeld: sql`${s.events.seatsHeld} - ${total}`, seatsSold: sql`${s.events.seatsSold} + ${total}` })
    .where(eq(s.events.id, eventId));
}

/** Used when payment lands after the hold was released: sell directly if seats remain. */
async function reserveSold(tx: Tx, eventId: string, counts: Map<string, number>): Promise<boolean> {
  let total = 0;
  for (const [catId, q] of counts) {
    total += q;
    const r = await tx
      .update(s.runCategories)
      .set({ seatsSold: sql`${s.runCategories.seatsSold} + ${q}` })
      .where(and(eq(s.runCategories.id, catId), sql`${s.runCategories.seatsHeld} + ${s.runCategories.seatsSold} + ${q} <= ${s.runCategories.capacity}`))
      .returning({ id: s.runCategories.id });
    if (!r.length) throw new SeatsGone();
  }
  const r = await tx
    .update(s.events)
    .set({ seatsSold: sql`${s.events.seatsSold} + ${total}` })
    .where(and(eq(s.events.id, eventId), sql`${s.events.seatsHeld} + ${s.events.seatsSold} + ${total} <= ${s.events.capacity}`))
    .returning({ id: s.events.id });
  if (!r.length) throw new SeatsGone();
  return true;
}
class SeatsGone extends Error {}

/** Sold seats go back on sale (refund / cancellation). */
export async function releaseSold(tx: Tx, eventId: string, counts: Map<string, number>) {
  let total = 0;
  for (const [catId, q] of counts) {
    total += q;
    await tx.update(s.runCategories).set({ seatsSold: sql`greatest(${s.runCategories.seatsSold} - ${q}, 0)` }).where(eq(s.runCategories.id, catId));
  }
  await tx.update(s.events).set({ seatsSold: sql`greatest(${s.events.seatsSold} - ${total}, 0)` }).where(eq(s.events.id, eventId));
}

async function setStatus(tx: Tx, b: Booking, to: BookingStatus, actor: string, meta?: Record<string, unknown>, extra: Partial<typeof s.bookings.$inferInsert> = {}) {
  await tx.update(s.bookings).set({ status: to, updatedAt: new Date(), ...extra }).where(eq(s.bookings.id, b.id));
  await audit(tx, { entity: "booking", entityId: b.id, action: "status", from: b.status, to, actor, meta });
  b.status = to;
}

/* ─────────────────────── hold expiry ─────────────────────── */

/**
 * Releases holds of pending/failed bookings whose 15-min window passed.
 * Called on every event read + booking creation ("check on read"), and by /api/cron/release-holds.
 */
export async function releaseExpiredHolds(eventId?: string): Promise<number> {
  const db = await getDb();
  const due = await db
    .select({ id: s.bookings.id })
    .from(s.bookings)
    .where(
      and(
        inArray(s.bookings.status, ["pending", "failed"]),
        eq(s.bookings.holdReleased, false),
        lt(s.bookings.holdExpiresAt, new Date()),
        eventId ? eq(s.bookings.eventId, eventId) : undefined,
      ),
    )
    .limit(100);
  let released = 0;
  for (const { id } of due) {
    await db.transaction(async (tx) => {
      const [b] = await tx.select().from(s.bookings).where(eq(s.bookings.id, id)).for("update");
      if (!b || b.holdReleased || !["pending", "failed"].includes(b.status) || b.holdExpiresAt >= new Date()) return;
      await releaseHeld(tx, b.eventId, await categoryCounts(tx, b.id));
      await setStatus(tx, b, "expired", "system:hold-expiry", undefined, { holdReleased: true });
      released++;
    });
  }
  return released;
}

/* ─────────────────────── create booking ─────────────────────── */

export const createBookingInput = z.object({
  eventId: z.uuid(),
  idempotencyKey: z.string().min(16).max(80),
  attendees: z.array(z.record(z.string(), z.unknown())).min(1).max(50),
  contact: z.object({ email: z.string(), phone: z.string() }),
});
export type CreateBookingInput = z.infer<typeof createBookingInput>;

export async function createPendingBooking(raw: unknown): Promise<{ bookingId: string; code: string }> {
  const parsed = createBookingInput.safeParse(raw);
  if (!parsed.success) throw new BookingError("INVALID", "Some details are missing. Please check the form.");
  const input = parsed.data;
  const db = await getDb();

  // Double-click / back-button safety: same idempotency key → same booking.
  const [existing] = await db.select({ id: s.bookings.id, code: s.bookings.code }).from(s.bookings).where(eq(s.bookings.idempotencyKey, input.idempotencyKey));
  if (existing) return { bookingId: existing.id, code: existing.code };

  await releaseExpiredHolds(input.eventId);

  const [event] = await db.select().from(s.events).where(eq(s.events.id, input.eventId));
  if (!event) throw new BookingError("NOT_FOUND", "This event no longer exists.");
  const now = new Date();
  if (
    event.status !== "published" ||
    event.startsAt < now ||
    (event.bookingOpensAt && event.bookingOpensAt > now) ||
    (event.bookingClosesAt && event.bookingClosesAt < now)
  ) {
    throw new BookingError("NOT_BOOKABLE", "Bookings for this run are closed.");
  }

  const cats = (await db.select().from(s.runCategories).where(eq(s.runCategories.eventId, event.id))).filter((c) => c.active);
  const [form] = await db
    .select()
    .from(s.eventFormSchemas)
    .where(and(eq(s.eventFormSchemas.eventId, event.id), eq(s.eventFormSchemas.version, event.formVersion)));
  const fields = form?.fields ?? (await import("../form-schema")).DEFAULT_FORM_FIELDS;

  // Validate every attendee against this event's form schema.
  const validator = attendeeValidator(fields, cats.map((c) => c.id));
  const fieldErrors: Record<string, string> = {};
  const attendees = input.attendees.map((a, i) => {
    const r = validator.safeParse(a);
    if (!r.success) {
      for (const issue of r.error.issues) fieldErrors[`attendees.${i}.${issue.path.join(".")}`] ??= issue.message;
      return null;
    }
    return r.data as Record<string, unknown>;
  });
  const contact = contactValidator.safeParse(input.contact);
  if (!contact.success) for (const issue of contact.error.issues) fieldErrors[`contact.${issue.path.join(".")}`] ??= issue.message;
  if (Object.keys(fieldErrors).length || !contact.success) {
    throw new BookingError("INVALID", "Please fix the highlighted fields.", fieldErrors);
  }
  const valid = attendees as Record<string, unknown>[];

  const counts = new Map<string, number>();
  for (const a of valid) counts.set(String(a.run_category), (counts.get(String(a.run_category)) ?? 0) + 1);

  const eventRemaining = event.capacity - event.seatsHeld - event.seatsSold;
  const qErr = validateQuantities(Object.fromEntries(counts), {
    maxPerBooking: event.maxPerBooking,
    eventRemaining,
    categories: cats.map((c) => ({ id: c.id, name: c.name, remaining: c.capacity - c.seatsHeld - c.seatsSold })),
  });
  if (qErr) throw new BookingError(qErr.code === "OVER_MAX" || qErr.code === "EMPTY" ? "INVALID" : "SOLD_OUT", quantityErrorMessage(qErr));

  // Server-side price, from DB prices only.
  const settings = await getSettings();
  const pricing = computePrice(
    cats
      .filter((c) => counts.has(c.id))
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => ({ categoryId: c.id, name: c.name, unitPricePaise: c.pricePaise, quantity: counts.get(c.id)! })),
    toFeeSettings(settings),
  );

  const lead = valid[0];
  const holdExpiresAt = new Date(Date.now() + env.holdMinutes * 60_000);

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateBookingCode();
    try {
      return await db.transaction(async (tx) => {
        const failedOn = await reserveHeld(tx, event.id, counts);
        if (failedOn) {
          const cat = cats.find((c) => c.id === failedOn);
          throw new BookingError("SOLD_OUT", cat ? `${cat.name} just sold out. Pick another distance.` : "This run just sold out.");
        }
        const [b] = await tx
          .insert(s.bookings)
          .values({
            code,
            eventId: event.id,
            status: "pending",
            contactName: String(lead.full_name),
            contactEmail: contact.data.email,
            contactPhone: contact.data.phone,
            quantity: pricing.quantity,
            subtotalPaise: pricing.subtotalPaise,
            feePaise: pricing.convenienceFeePaise,
            taxPaise: pricing.gstPaise,
            gatewayFeePaise: pricing.gatewayFeePaise,
            totalPaise: pricing.totalPaise,
            estimatedGatewayCostPaise: pricing.estimatedGatewayCostPaise,
            pricing,
            formVersion: event.formVersion,
            idempotencyKey: input.idempotencyKey,
            holdExpiresAt,
          })
          .returning();
        await tx.insert(s.attendees).values(
          valid.map((a, i) => {
            const { full_name, age, instagram, run_category, ...rest } = a;
            return {
              bookingId: b.id,
              position: i + 1,
              fullName: String(full_name),
              age: typeof age === "number" ? age : null,
              instagram: instagram ? String(instagram) : null,
              categoryId: String(run_category),
              answers: rest,
            };
          }),
        );
        await audit(tx, { entity: "booking", entityId: b.id, action: "created", to: "pending", actor: "public", meta: { quantity: pricing.quantity, totalPaise: pricing.totalPaise } });
        return { bookingId: b.id, code: b.code };
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (/bookings_code_unique|duplicate key.*code/i.test(msg)) continue; // code collision → retry
      if (/idempotency_key/i.test(msg)) {
        const [again] = await db.select({ id: s.bookings.id, code: s.bookings.code }).from(s.bookings).where(eq(s.bookings.idempotencyKey, input.idempotencyKey));
        if (again) return { bookingId: again.id, code: again.code };
      }
      if (/within_capacity/i.test(msg)) throw new BookingError("SOLD_OUT", "This run just sold out.");
      throw e;
    }
  }
  throw new Error("Could not allocate a booking code");
}

/* ─────────────────────── start / retry payment ─────────────────────── */

export type CheckoutParams = {
  provider: "mock" | "razorpay";
  keyId: string;
  orderId: string;
  amountPaise: number;
  currency: "INR";
  bookingId: string;
  bookingCode: string;
  holdExpiresAt: string;
  prefill: { name: string; email: string; contact: string };
  description: string;
};

export async function startPayment(bookingId: string): Promise<CheckoutParams> {
  const db = await getDb();
  const [b] = await db.select().from(s.bookings).where(eq(s.bookings.id, bookingId));
  if (!b) throw new BookingError("NOT_FOUND", "Booking not found.");
  if (b.status === "confirmed" || b.status === "paid") throw new BookingError("BAD_STATE", "This booking is already paid.");
  if (!["pending", "failed"].includes(b.status) || b.holdReleased) throw new BookingError("HOLD_EXPIRED", "Your 15-minute hold expired. Please start a new booking.");
  if (b.holdExpiresAt < new Date()) {
    await releaseExpiredHolds(b.eventId);
    throw new BookingError("HOLD_EXPIRED", "Your 15-minute hold expired. Please start a new booking.");
  }
  const [event] = await db.select({ title: s.events.title }).from(s.events).where(eq(s.events.id, b.eventId));
  const provider = getPaymentProvider();

  // Reuse an open order for the same amount (double clicks, retries after failure).
  const [open] = await db
    .select()
    .from(s.payments)
    .where(and(eq(s.payments.bookingId, b.id), eq(s.payments.status, "created"), eq(s.payments.provider, provider.name), eq(s.payments.amountPaise, b.totalPaise)));
  let orderId = open?.orderId;
  if (!orderId) {
    let order;
    try {
      order = await provider.createOrder({ amountPaise: b.totalPaise, receipt: b.code, notes: { event_id: b.eventId, booking_id: b.id, booking_code: b.code } });
    } catch (e) {
      console.error("[payments] createOrder failed", e);
      throw new BookingError("PROVIDER", "Payment gateway is not responding. Please try again in a moment.");
    }
    await db.insert(s.payments).values({ bookingId: b.id, provider: provider.name, orderId: order.id, amountPaise: order.amount, status: "created" });
    await audit(db, { entity: "booking", entityId: b.id, action: "order_created", actor: "public", meta: { orderId: order.id, provider: provider.name } });
    orderId = order.id;
  }
  return {
    provider: provider.name,
    keyId: provider.keyId,
    orderId,
    amountPaise: b.totalPaise,
    currency: "INR",
    bookingId: b.id,
    bookingCode: b.code,
    holdExpiresAt: b.holdExpiresAt.toISOString(),
    prefill: { name: b.contactName, email: b.contactEmail, contact: b.contactPhone },
    description: `${event?.title ?? "Chal Dod run"} · ${b.quantity} ${b.quantity === 1 ? "runner" : "runners"}`,
  };
}

/* ─────────────────────── confirmation core ─────────────────────── */

type ConfirmOutcome = "confirmed" | "already_confirmed" | "review" | "ignored";

/**
 * The ONE place a booking becomes confirmed. Runs inside a transaction holding
 * the booking row lock, so checkout-callback and webhook can race safely.
 */
async function confirmBookingTx(tx: Tx, bookingId: string, capturedPaise: number, actor: string): Promise<ConfirmOutcome> {
  const [b] = await tx.select().from(s.bookings).where(eq(s.bookings.id, bookingId)).for("update");
  if (!b) return "ignored";
  if (b.status === "confirmed") {
    if (capturedPaise !== b.totalPaise) {
      await tx.update(s.bookings).set({ reviewReason: `amount_mismatch: expected ${b.totalPaise}, captured ${capturedPaise}` }).where(eq(s.bookings.id, b.id));
      await audit(tx, { entity: "booking", entityId: b.id, action: "flag_review", actor, meta: { capturedPaise } });
    }
    return "already_confirmed";
  }
  if (b.status === "refunded" || b.status === "cancelled") {
    await tx.update(s.bookings).set({ reviewReason: `payment_after_${b.status}` }).where(eq(s.bookings.id, b.id));
    await audit(tx, { entity: "booking", entityId: b.id, action: "flag_review", actor, meta: { capturedPaise, reason: `payment_after_${b.status}` } });
    return "review";
  }
  if (capturedPaise !== b.totalPaise) {
    await setStatus(tx, b, "paid", actor, { capturedPaise }, { reviewReason: `amount_mismatch: expected ${b.totalPaise}, captured ${capturedPaise}` });
    return "review";
  }
  if (b.status !== "paid") await setStatus(tx, b, "paid", actor, { capturedPaise });

  const counts = await categoryCounts(tx, b.id);
  if (!b.holdReleased) {
    await moveHeldToSold(tx, b.eventId, counts);
  } else {
    // Paid after the hold expired: confirm only if seats are still free.
    try {
      await tx.execute(sql`savepoint resell`);
      await reserveSold(tx, b.eventId, counts);
      await tx.execute(sql`release savepoint resell`);
    } catch (e) {
      if (!(e instanceof SeatsGone)) throw e;
      await tx.execute(sql`rollback to savepoint resell`);
      await tx.update(s.bookings).set({ reviewReason: "paid_after_hold_expired_no_seats: refund required" }).where(eq(s.bookings.id, b.id));
      await audit(tx, { entity: "booking", entityId: b.id, action: "flag_review", actor, meta: { reason: "paid_after_expiry_no_seats" } });
      return "review";
    }
  }
  await setStatus(tx, b, "confirmed", actor, undefined, { confirmedAt: new Date(), holdReleased: true });
  return "confirmed";
}

async function afterConfirm(bookingId: string, outcome: ConfirmOutcome) {
  if (outcome !== "confirmed") return;
  try {
    await onBookingConfirmed(bookingId);
  } catch (e) {
    console.error("[bookings] post-confirm hook failed (email will retry)", e);
  }
}

/* ─────────────────────── checkout success callback ─────────────────────── */

export async function confirmFromCheckout(p: { orderId: string; paymentId: string; signature: string }) {
  const provider = getPaymentProvider();
  if (!verifyCheckoutSignature(p, provider.keySecret)) throw new BookingError("SIGNATURE", "We couldn't verify this payment. If money was deducted, it will be confirmed automatically or refunded.");
  const db = await getDb();
  const result = await db.transaction(async (tx) => {
    const [pay] = await tx.select().from(s.payments).where(eq(s.payments.orderId, p.orderId)).for("update");
    if (!pay) throw new BookingError("NOT_FOUND", "Payment order not found.");
    if (pay.paymentId && pay.paymentId !== p.paymentId) {
      // A second successful payment for the same order: never silently drop it.
      await tx.update(s.bookings).set({ reviewReason: `duplicate_payment: ${p.paymentId}` }).where(eq(s.bookings.id, pay.bookingId));
      await audit(tx, { entity: "booking", entityId: pay.bookingId, action: "flag_review", actor: "checkout", meta: { duplicatePaymentId: p.paymentId } });
      return { bookingId: pay.bookingId, outcome: "review" as ConfirmOutcome };
    }
    if (pay.status !== "captured") {
      await tx
        .update(s.payments)
        .set({ paymentId: p.paymentId, status: "captured", capturedAmountPaise: pay.amountPaise, updatedAt: new Date() })
        .where(eq(s.payments.id, pay.id));
    }
    // The order amount was fixed server-side, so a valid signature proves this amount.
    const outcome = await confirmBookingTx(tx, pay.bookingId, pay.amountPaise, "checkout");
    return { bookingId: pay.bookingId, outcome };
  });
  await afterConfirm(result.bookingId, result.outcome);
  const [b] = await db.select({ code: s.bookings.code, status: s.bookings.status }).from(s.bookings).where(eq(s.bookings.id, result.bookingId));
  return { ...result, code: b.code, status: b.status };
}

/* ─────────────────────── webhook (source of truth) ─────────────────────── */

type RzpPaymentEntity = { id: string; order_id: string; amount: number; currency: string; status: string; method?: string; error_description?: string; error_reason?: string };
type RzpWebhook = { event: string; payload?: { payment?: { entity?: RzpPaymentEntity }; order?: { entity?: { id: string; amount_paid?: number } } } };

export async function processWebhook(rawBody: string, signature: string | null, eventIdHeader: string | null) {
  const provider = getPaymentProvider();
  if (!verifyWebhookSignature(rawBody, signature, provider.webhookSecret)) {
    return { status: 400 as const, body: { error: "invalid signature" } };
  }
  let evt: RzpWebhook;
  try {
    evt = JSON.parse(rawBody);
  } catch {
    return { status: 400 as const, body: { error: "invalid json" } };
  }
  const eventId = eventIdHeader || `body_${createHash("sha256").update(rawBody).digest("hex")}`;
  const db = await getDb();

  const res = await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(s.webhookEvents)
      .values({ id: eventId, provider: provider.name, type: evt.event ?? "unknown", payload: evt as unknown as Record<string, unknown> })
      .onConflictDoNothing()
      .returning({ id: s.webhookEvents.id });
    if (!inserted.length) return { outcome: "duplicate" as const, bookingId: null as string | null, confirm: "ignored" as ConfirmOutcome };

    const pe = evt.payload?.payment?.entity;
    let outcome = "ignored";
    let bookingId: string | null = null;
    let confirm: ConfirmOutcome = "ignored";

    if (pe && (evt.event === "payment.captured" || evt.event === "order.paid")) {
      if (pe.currency !== "INR") outcome = "wrong_currency";
      const [pay] = await tx.select().from(s.payments).where(eq(s.payments.orderId, pe.order_id)).for("update");
      if (!pay) outcome = "unknown_order";
      else {
        bookingId = pay.bookingId;
        if (pay.paymentId && pay.paymentId !== pe.id && pay.status === "captured") {
          await tx.update(s.bookings).set({ reviewReason: `duplicate_payment: ${pe.id}` }).where(eq(s.bookings.id, pay.bookingId));
          await audit(tx, { entity: "booking", entityId: pay.bookingId, action: "flag_review", actor: "webhook", meta: { duplicatePaymentId: pe.id } });
          outcome = "duplicate_payment";
          confirm = "review";
        } else {
          await tx
            .update(s.payments)
            .set({ paymentId: pe.id, status: "captured", capturedAmountPaise: pe.amount, method: pe.method ?? null, raw: pe as unknown as Record<string, unknown>, updatedAt: new Date() })
            .where(eq(s.payments.id, pay.id));
          confirm = pe.currency === "INR" ? await confirmBookingTx(tx, pay.bookingId, pe.amount, "webhook") : "review";
          outcome = confirm;
        }
      }
    } else if (pe && evt.event === "payment.failed") {
      const [pay] = await tx.select().from(s.payments).where(eq(s.payments.orderId, pe.order_id)).for("update");
      if (!pay) outcome = "unknown_order";
      else {
        bookingId = pay.bookingId;
        if (pay.status !== "captured") {
          await tx
            .update(s.payments)
            .set({ status: "failed", paymentId: pay.paymentId ?? null, errorReason: pe.error_description ?? pe.error_reason ?? "failed", raw: pe as unknown as Record<string, unknown>, updatedAt: new Date() })
            .where(eq(s.payments.id, pay.id));
          // Close the failed order so a retry creates a fresh one; keep the seat hold for retry.
          const [b] = await tx.select().from(s.bookings).where(eq(s.bookings.id, pay.bookingId)).for("update");
          if (b && b.status === "pending") await setStatus(tx, b, "failed", "webhook", { reason: pe.error_description });
        }
        outcome = "failed_recorded";
      }
    }
    await tx.update(s.webhookEvents).set({ outcome }).where(eq(s.webhookEvents.id, eventId));
    return { outcome, bookingId, confirm };
  });

  if (res.bookingId) await afterConfirm(res.bookingId, res.confirm);
  return { status: 200 as const, body: { ok: true, outcome: res.outcome } };
}

/* ─────────────────────── reads ─────────────────────── */

export async function getBookingByCode(code: string) {
  const db = await getDb();
  const [b] = await db.select().from(s.bookings).where(eq(s.bookings.code, code));
  if (!b) return null;
  const [event] = await db.select().from(s.events).where(eq(s.events.id, b.eventId));
  const atts = await db
    .select({ a: s.attendees, categoryName: s.runCategories.name })
    .from(s.attendees)
    .innerJoin(s.runCategories, eq(s.runCategories.id, s.attendees.categoryId))
    .where(eq(s.attendees.bookingId, b.id))
    .orderBy(s.attendees.position);
  return { booking: b, event, attendees: atts.map((r) => ({ ...r.a, categoryName: r.categoryName })) };
}
export type BookingDetail = NonNullable<Awaited<ReturnType<typeof getBookingByCode>>>;
