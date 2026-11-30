import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  checkoutSignature,
  verifyCheckoutSignature,
  verifyWebhookSignature,
  webhookSignature,
} from "@/lib/payments/signatures";

const KEY_SECRET = "rzp_test_key_secret";
const WEBHOOK_SECRET = "whsec_test_123";
const ORDER_ID = "order_N8sFq3x1yZ";
const PAYMENT_ID = "pay_N8sGa9b2cD";

const independentHmac = (secret: string, data: string) => createHmac("sha256", secret).update(data).digest("hex");

describe("checkout signature", () => {
  const sig = checkoutSignature(ORDER_ID, PAYMENT_ID, KEY_SECRET);

  it("equals HMAC_SHA256(key_secret, `order_id|payment_id`) hex", () => {
    expect(sig).toBe(independentHmac(KEY_SECRET, `${ORDER_ID}|${PAYMENT_ID}`));
    expect(sig).toMatch(/^[a-f0-9]{64}$/);
  });

  it("verifies a correct signature", () => {
    expect(verifyCheckoutSignature({ orderId: ORDER_ID, paymentId: PAYMENT_ID, signature: sig }, KEY_SECRET)).toBe(true);
  });

  it("rejects a wrong signature", () => {
    const wrong = (sig[0] === "a" ? "b" : "a") + sig.slice(1);
    expect(verifyCheckoutSignature({ orderId: ORDER_ID, paymentId: PAYMENT_ID, signature: wrong }, KEY_SECRET)).toBe(false);
  });

  it("rejects the right signature checked with the wrong secret", () => {
    expect(verifyCheckoutSignature({ orderId: ORDER_ID, paymentId: PAYMENT_ID, signature: sig }, "other")).toBe(false);
  });

  it("rejects non-hex / wrong-length / uppercase signatures", () => {
    for (const signature of ["", "not-hex", "z".repeat(64), sig.slice(0, 63), `${sig}0`, sig.toUpperCase()]) {
      expect(verifyCheckoutSignature({ orderId: ORDER_ID, paymentId: PAYMENT_ID, signature }, KEY_SECRET), signature).toBe(false);
    }
  });

  it("rejects swapped order and payment ids", () => {
    expect(verifyCheckoutSignature({ orderId: PAYMENT_ID, paymentId: ORDER_ID, signature: sig }, KEY_SECRET)).toBe(false);
  });

  it("rejects missing ids", () => {
    expect(verifyCheckoutSignature({ orderId: "", paymentId: PAYMENT_ID, signature: sig }, KEY_SECRET)).toBe(false);
    expect(verifyCheckoutSignature({ orderId: ORDER_ID, paymentId: "", signature: sig }, KEY_SECRET)).toBe(false);
  });
});

describe("webhook signature", () => {
  const rawBody = JSON.stringify({
    event: "payment.captured",
    payload: { payment: { entity: { id: PAYMENT_ID, order_id: ORDER_ID, amount: 153318, currency: "INR" } } },
  });
  const sig = webhookSignature(rawBody, WEBHOOK_SECRET);

  it("equals HMAC_SHA256(webhook_secret, rawBody) hex", () => {
    expect(sig).toBe(independentHmac(WEBHOOK_SECRET, rawBody));
  });

  it("verifies against the exact raw body", () => {
    expect(verifyWebhookSignature(rawBody, sig, WEBHOOK_SECRET)).toBe(true);
  });

  it("fails if any single byte of the body changes", () => {
    for (let i = 0; i < rawBody.length; i++) {
      const code = rawBody.charCodeAt(i);
      const mutated = rawBody.slice(0, i) + String.fromCharCode(code ^ 1) + rawBody.slice(i + 1);
      if (verifyWebhookSignature(mutated, sig, WEBHOOK_SECRET)) throw new Error(`byte ${i} change not detected`);
    }
  });

  it("fails on re-serialised JSON (whitespace differences)", () => {
    const pretty = JSON.stringify(JSON.parse(rawBody), null, 2);
    expect(verifyWebhookSignature(pretty, sig, WEBHOOK_SECRET)).toBe(false);
  });

  it("fails when the header is null or empty", () => {
    expect(verifyWebhookSignature(rawBody, null, WEBHOOK_SECRET)).toBe(false);
    expect(verifyWebhookSignature(rawBody, "", WEBHOOK_SECRET)).toBe(false);
  });

  it("fails with the wrong secret or a malformed header", () => {
    expect(verifyWebhookSignature(rawBody, sig, "other")).toBe(false);
    expect(verifyWebhookSignature(rawBody, "nothex", WEBHOOK_SECRET)).toBe(false);
    expect(verifyWebhookSignature(rawBody, sig.toUpperCase(), WEBHOOK_SECRET)).toBe(false);
  });
});
