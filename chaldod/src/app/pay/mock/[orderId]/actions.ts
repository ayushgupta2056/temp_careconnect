"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { randomCode } from "@/lib/crypto";
import { getDb, schema as s } from "@/lib/db";
import { env } from "@/lib/env";
import { checkoutSignature, webhookSignature } from "@/lib/payments/signatures";
import { ticketAccessToken } from "@/lib/qr-token";
import { processWebhook } from "@/lib/services/bookings";

/**
 * MOCK GATEWAY ONLY. Simulates what Razorpay does after the user pays:
 *  - sends a signed webhook (through the exact same processWebhook() as production)
 *  - returns a signed checkout response that the browser posts to /api/payments/verify
 * Disabled unless PAYMENT_PROVIDER=mock.
 */

const ALNUM = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const orderIdSchema = z.string().regex(/^order_mock[A-Za-z0-9]{14}$/);

async function loadOrder(orderId: string) {
  if (env.paymentProvider !== "mock") throw new Error("Mock payments are disabled");
  if (!orderIdSchema.safeParse(orderId).success) throw new Error("Unknown order");
  const db = await getDb();
  const [row] = await db
    .select({ pay: s.payments, code: s.bookings.code, slug: s.events.slug, bookingId: s.bookings.id })
    .from(s.payments)
    .innerJoin(s.bookings, eq(s.bookings.id, s.payments.bookingId))
    .innerJoin(s.events, eq(s.events.id, s.bookings.eventId))
    .where(eq(s.payments.orderId, orderId));
  if (!row) throw new Error("Unknown order");
  return row;
}

async function sendWebhook(event: "payment.captured" | "payment.failed", orderId: string, paymentId: string, amount: number) {
  const body = JSON.stringify({
    entity: "event",
    account_id: "acc_mock",
    event,
    contains: ["payment"],
    payload: {
      payment: {
        entity: {
          id: paymentId,
          entity: "payment",
          amount,
          currency: "INR",
          status: event === "payment.captured" ? "captured" : "failed",
          order_id: orderId,
          method: "upi",
          captured: event === "payment.captured",
          ...(event === "payment.failed" ? { error_code: "BAD_REQUEST_ERROR", error_description: "Payment was declined by the bank (simulated)", error_reason: "payment_failed" } : {}),
        },
      },
    },
    created_at: Math.floor(Date.now() / 1000),
  });
  const sig = webhookSignature(body, env.mockPayments.webhookSecret);
  return processWebhook(body, sig, `evt_mock${randomCode(14, ALNUM)}`);
}

export type MockResult =
  | { kind: "verify"; response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string } }
  | { kind: "redirect"; to: string }
  | { kind: "error"; message: string };

export async function mockPay(orderId: string, mode: "normal" | "webhook_only" | "callback_only" | "wrong_amount"): Promise<MockResult> {
  try {
    const o = await loadOrder(orderId);
    if (o.pay.status === "captured") return { kind: "redirect", to: `/booking/${o.code}?t=${ticketAccessToken(o.code, env.ticketSecret)}` };
    const paymentId = `pay_mock${randomCode(14, ALNUM)}`;
    if (mode === "wrong_amount") {
      // Simulates a tampered/partial capture: the webhook must flag the booking, never confirm it.
      await sendWebhook("payment.captured", orderId, paymentId, o.pay.amountPaise - 100);
      return { kind: "redirect", to: `/booking/${o.code}?t=${ticketAccessToken(o.code, env.ticketSecret)}` };
    }
    if (mode !== "callback_only") await sendWebhook("payment.captured", orderId, paymentId, o.pay.amountPaise);
    if (mode === "webhook_only") return { kind: "redirect", to: `/pay/mock/${orderId}?closed=1` };
    return {
      kind: "verify",
      response: { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: checkoutSignature(orderId, paymentId, env.mockPayments.keySecret) },
    };
  } catch (e) {
    return { kind: "error", message: e instanceof Error ? e.message : "Mock payment failed" };
  }
}

export async function mockFail(orderId: string): Promise<MockResult> {
  try {
    const o = await loadOrder(orderId);
    if (o.pay.status === "captured") return { kind: "error", message: "This order is already paid." };
    await sendWebhook("payment.failed", orderId, `pay_mock${randomCode(14, ALNUM)}`, o.pay.amountPaise);
    return { kind: "redirect", to: `/events/${o.slug}/book?retry=${o.bookingId}&failed=1` };
  } catch (e) {
    return { kind: "error", message: e instanceof Error ? e.message : "Mock payment failed" };
  }
}

export async function mockCancel(orderId: string): Promise<MockResult> {
  try {
    const o = await loadOrder(orderId);
    return { kind: "redirect", to: `/events/${o.slug}/book?retry=${o.bookingId}&cancelled=1` };
  } catch (e) {
    return { kind: "error", message: e instanceof Error ? e.message : "Mock payment failed" };
  }
}
