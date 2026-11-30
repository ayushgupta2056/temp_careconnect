import { createHmac, randomUUID } from "node:crypto";
import { expect, type APIRequestContext, type Page } from "@playwright/test";

/**
 * Dev fallback secrets from src/lib/env.ts. The e2e server runs without these env vars set,
 * so tests can sign webhooks / QR tokens exactly like the server does.
 */
export const DEV_QR_SECRET = "dev-qr-secret-change-me-please!!";
export const DEV_MOCK_WEBHOOK_SECRET = "dev-mock-webhook-secret-123456";
export const DEV_MOCK_KEY_SECRET = "dev-mock-payment-secret-123456";
export const ADMIN = { email: "admin@chaldod.test", password: "chaldod-admin-123" };

export type Category = { id: string; name: string; pricePaise: number; remaining: number };
export type BookableEvent = { id: string; slug: string; title: string; maxPerBooking: number; categories: Category[] };

/** Same rules as src/lib/money.ts formatINR (display only). */
export function formatINR(paise: number): string {
  const rupees = Math.trunc(paise / 100);
  const rem = paise % 100;
  const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });
  if (rem === 0) return inr.format(rupees).replace(/\.00$/, "");
  return `₹${rupees.toLocaleString("en-IN")}.${String(rem).padStart(2, "0")}`;
}

/** Event slugs linked from the home page, in page order. */
export async function eventSlugsFromHome(request: APIRequestContext): Promise<string[]> {
  const html = await (await request.get("/")).text();
  const slugs = [...html.matchAll(/href="\/events\/([a-z0-9-]+)(?:\/book)?"/g)].map((m) => m[1]);
  return [...new Set(slugs)];
}

/** Reads the BookingFlow props serialized into the /events/<slug>/book HTML. Null if not bookable (redirects away). */
export async function readBookPage(request: APIRequestContext, slug: string): Promise<BookableEvent | null> {
  const res = await request.get(`/events/${slug}/book`, { maxRedirects: 0 });
  if (res.status() !== 200) return null;
  const html = (await res.text()).replace(/\\"/g, '"');
  const ev = html.match(/"event":\{"id":"([0-9a-f-]{36})","slug":"([^"]+)","title":"([^"]*)"/);
  const max = html.match(/"maxPerBooking":(\d+)/);
  const cats = html.match(/"categories":(\[\{"id":"[^\]]*\])/);
  if (!ev || !max || !cats) return null;
  return { id: ev[1], slug: ev[2], title: ev[3], maxPerBooking: Number(max[1]), categories: JSON.parse(cats[1]) as Category[] };
}

/** First upcoming event on the home page that can be booked right now. */
export async function firstBookableEvent(request: APIRequestContext): Promise<BookableEvent> {
  for (const slug of await eventSlugsFromHome(request)) {
    const e = await readBookPage(request, slug);
    if (e && e.categories.some((c) => c.remaining > 0)) return e;
  }
  throw new Error("No bookable event found on the home page");
}

export async function quoteTotal(request: APIRequestContext, eventId: string, counts: Record<string, number>): Promise<number> {
  const res = await request.post("/api/quote", { data: { eventId, counts } });
  expect(res.status(), await res.text()).toBe(200);
  return (await res.json()).pricing.totalPaise as number;
}

export function attendee(name: string, categoryId: string, extra: Record<string, unknown> = {}) {
  return { full_name: name, age: 28, instagram: "", run_category: categoryId, ...extra };
}

export type CreatedBooking = {
  bookingId: string;
  code: string;
  checkout: { orderId: string; amountPaise: number; bookingId: string; bookingCode: string; provider: string };
};

export async function createBooking(
  request: APIRequestContext,
  e: BookableEvent,
  n: number,
  opts: { idempotencyKey?: string; extraBody?: Record<string, unknown> } = {},
) {
  const cat = e.categories.find((c) => c.remaining >= n) ?? e.categories[0];
  const attendees = Array.from({ length: n }, (_, i) => attendee(`E2E Runner ${i + 1}`, cat.id));
  return request.post("/api/bookings", {
    data: {
      eventId: e.id,
      idempotencyKey: opts.idempotencyKey ?? `e2e-${randomUUID()}`,
      attendees,
      contact: { email: "e2e.runner@example.com", phone: "9876543210" },
      ...opts.extraBody,
    },
  });
}

export const hmacHex = (secret: string, data: string) => createHmac("sha256", secret).update(data).digest("hex");

/** QR payload exactly as src/lib/qr-token.ts signs it. */
export function signQr(code: string, secret = DEV_QR_SECRET) {
  return `CHALDOD:v1:${code}.${createHmac("sha256", secret).update(`v1:${code}`).digest("base64url")}`;
}

export function capturedWebhookBody(orderId: string, amount: number, paymentId = `pay_e2e${Date.now()}`) {
  return JSON.stringify({
    entity: "event",
    event: "payment.captured",
    contains: ["payment"],
    payload: { payment: { entity: { id: paymentId, entity: "payment", amount, currency: "INR", status: "captured", order_id: orderId, method: "upi", captured: true } } },
    created_at: Math.floor(Date.now() / 1000),
  });
}

export async function postWebhook(request: APIRequestContext, body: string, signature: string, eventId: string) {
  return request.post("/api/webhooks/razorpay", {
    data: body,
    headers: { "content-type": "application/json", "x-razorpay-signature": signature, "x-razorpay-event-id": eventId },
  });
}

/** Signs in on /scan/login with the bootstrap admin (email + password tab). */
export async function scanLogin(page: Page) {
  await page.goto("/scan/login");
  await page.getByRole("textbox", { name: "Email" }).fill(ADMIN.email);
  await page.getByLabel("Password").fill(ADMIN.password);
  await page.getByRole("button", { name: /start scanning/i }).click();
  await page.waitForURL(/\/scan$/);
}
