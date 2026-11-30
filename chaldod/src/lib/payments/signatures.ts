import { hmacHex, safeEqual } from "../crypto";

/**
 * Razorpay signature rules (identical for the real gateway and our mock):
 *  - Checkout success: HMAC_SHA256(key_secret, `${order_id}|${payment_id}`) hex === razorpay_signature
 *  - Webhook:          HMAC_SHA256(webhook_secret, rawBody) hex === X-Razorpay-Signature
 */
export function checkoutSignature(orderId: string, paymentId: string, keySecret: string): string {
  return hmacHex(keySecret, `${orderId}|${paymentId}`);
}

export function verifyCheckoutSignature(
  p: { orderId: string; paymentId: string; signature: string },
  keySecret: string,
): boolean {
  if (!p.orderId || !p.paymentId || !/^[a-f0-9]{64}$/.test(p.signature)) return false;
  return safeEqual(checkoutSignature(p.orderId, p.paymentId, keySecret), p.signature);
}

export function webhookSignature(rawBody: string, webhookSecret: string): string {
  return hmacHex(webhookSecret, rawBody);
}

export function verifyWebhookSignature(rawBody: string, signature: string | null, webhookSecret: string): boolean {
  if (!signature || !/^[a-f0-9]{64}$/.test(signature)) return false;
  return safeEqual(webhookSignature(rawBody, webhookSecret), signature);
}
