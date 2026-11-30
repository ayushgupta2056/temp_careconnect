import "server-only";
import { env } from "../env";
import { randomCode } from "../crypto";

export type CreatedOrder = { id: string; amount: number; currency: "INR" };

export interface PaymentProvider {
  name: "mock" | "razorpay";
  keyId: string;
  keySecret: string;
  webhookSecret: string;
  createOrder(p: { amountPaise: number; receipt: string; notes: Record<string, string> }): Promise<CreatedOrder>;
}

const ALNUM = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/**
 * Mock gateway: no network, no money. Orders/payments get Razorpay-shaped ids and
 * every callback/webhook is HMAC-signed exactly like Razorpay, so the same
 * verification code paths run in tests as in production.
 */
const mockProvider: PaymentProvider = {
  name: "mock",
  keyId: env.mockPayments.keyId,
  get keySecret() { return env.mockPayments.keySecret; },
  get webhookSecret() { return env.mockPayments.webhookSecret; },
  async createOrder({ amountPaise }) {
    return { id: `order_mock${randomCode(14, ALNUM)}`, amount: amountPaise, currency: "INR" };
  },
};

/** Real Razorpay Orders API (Standard Checkout). Enabled with PAYMENT_PROVIDER=razorpay. */
const razorpayProvider: PaymentProvider = {
  name: "razorpay",
  get keyId() { return env.razorpay.keyId; },
  get keySecret() { return env.razorpay.keySecret; },
  get webhookSecret() { return env.razorpay.webhookSecret; },
  async createOrder({ amountPaise, receipt, notes }) {
    const { keyId, keySecret } = env.razorpay;
    if (!keyId || !keySecret) throw new Error("Razorpay keys are not configured");
    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      },
      body: JSON.stringify({ amount: amountPaise, currency: "INR", receipt: receipt.slice(0, 40), notes }),
      cache: "no-store",
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Razorpay order failed (${res.status}): ${body.slice(0, 300)}`);
    }
    const o = (await res.json()) as { id: string; amount: number; currency: string };
    if (o.amount !== amountPaise || o.currency !== "INR") throw new Error("Razorpay returned an unexpected order amount");
    return { id: o.id, amount: o.amount, currency: "INR" };
  },
};

export function getPaymentProvider(): PaymentProvider {
  return env.paymentProvider === "razorpay" ? razorpayProvider : mockProvider;
}
