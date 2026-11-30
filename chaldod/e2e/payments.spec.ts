import { createHmac, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import {
  capturedWebhookBody,
  createBooking,
  DEV_MOCK_WEBHOOK_SECRET,
  firstBookableEvent,
  formatINR,
  hmacHex,
  postWebhook,
  quoteTotal,
  type BookableEvent,
  type CreatedBooking,
} from "./helpers";

/** Integration tests for money paths: everything goes through the running server's HTTP API. */

const ticketToken = (code: string) => createHmac("sha256", "dev-ticket-secret-change-me-please").update(`ticket:${code}`).digest("base64url").slice(0, 32);

let event: BookableEvent;

test.beforeAll(async ({ request }) => {
  event = await firstBookableEvent(request);
});

async function book(request: Parameters<typeof createBooking>[0], n = 1): Promise<CreatedBooking> {
  const res = await createBooking(request, event, n);
  expect(res.status(), await res.text()).toBe(201);
  return res.json();
}

test("failed payment keeps the hold, offers a retry, and the retry confirms", async ({ page }) => {
  const b = await book(page.request, 2);
  await page.goto(`/pay/mock/${b.checkout.orderId}`);
  await page.getByText("Simulate edge cases").click();
  await page.getByTestId("mock-fail").click();

  await page.waitForURL(new RegExp(`/events/${event.slug}/book\\?retry=${b.bookingId}&failed=1`));
  await expect(page.getByRole("alert").filter({ hasText: /payment didn.t go through/i })).toBeVisible();
  await expect(page.getByText(`Booking ${b.code}`)).toBeVisible();
  const retry = page.getByRole("button", { name: /retry payment/i });
  await expect(retry).toContainText(formatINR(b.checkout.amountPaise));
  await retry.click();

  // The failed order was closed, so the retry opens a fresh one.
  await page.waitForURL(/\/pay\/mock\/order_mock/);
  expect(page.url()).not.toContain(b.checkout.orderId);
  await page.getByTestId("mock-pay").click();
  await page.waitForURL(new RegExp(`/booking/${b.code}\\?t=[^&]+&new=1`), { timeout: 60_000 });
  await expect(page.getByRole("heading", { level: 1, name: /you.re in/i })).toBeVisible();
});

test("same idempotency key returns the same booking (double tap / back button)", async ({ request }) => {
  const key = `e2e-idem-${randomUUID()}`;
  const r1 = await createBooking(request, event, 1, { idempotencyKey: key });
  const r2 = await createBooking(request, event, 1, { idempotencyKey: key });
  expect(r1.status()).toBe(201);
  expect(r2.status()).toBe(201);
  const [a, b] = [await r1.json(), await r2.json()];
  expect(b.bookingId).toBe(a.bookingId);
  expect(b.code).toBe(a.code);
  // ...and reuses the open payment order instead of creating a second one.
  expect(b.checkout.orderId).toBe(a.checkout.orderId);
});

test("webhook: bad signature is rejected, a replayed event is a no-op", async ({ request }) => {
  const b = await book(request);
  const body = capturedWebhookBody(b.checkout.orderId, b.checkout.amountPaise);
  const eventId = `evt_e2e${Date.now()}`;

  const bad = await postWebhook(request, body, hmacHex("not-the-webhook-secret", body), eventId);
  expect(bad.status()).toBe(400);
  const missing = await request.post("/api/webhooks/razorpay", { data: body, headers: { "content-type": "application/json" } });
  expect(missing.status()).toBe(400);
  // Signature over a different body (tampered amount) is rejected too.
  const tampered = body.replace(`"amount":${b.checkout.amountPaise}`, '"amount":100');
  expect((await postWebhook(request, tampered, hmacHex(DEV_MOCK_WEBHOOK_SECRET, body), eventId)).status()).toBe(400);

  const sig = hmacHex(DEV_MOCK_WEBHOOK_SECRET, body);
  const first = await postWebhook(request, body, sig, eventId);
  expect(first.status()).toBe(200);
  expect((await first.json()).outcome).toBe("confirmed");
  const replay = await postWebhook(request, body, sig, eventId);
  expect(replay.status()).toBe(200);
  expect((await replay.json()).outcome).toBe("duplicate");

  const qr = await request.get(`/api/tickets/${b.code}/qr.png?t=${ticketToken(b.code)}`);
  expect(qr.status(), "booking confirmed by the webhook alone").toBe(200);
});

test("captured amount lower than the order amount never confirms the booking", async ({ page, request }) => {
  const b = await book(request);
  const body = capturedWebhookBody(b.checkout.orderId, b.checkout.amountPaise - 100);
  const res = await postWebhook(request, body, hmacHex(DEV_MOCK_WEBHOOK_SECRET, body), `evt_e2e_short${Date.now()}`);
  expect(res.status()).toBe(200);
  expect((await res.json()).outcome).toBe("review");

  // Ticket assets are only served for confirmed bookings.
  expect((await request.get(`/api/tickets/${b.code}/qr.png?t=${ticketToken(b.code)}`)).status()).toBe(404);
  await page.goto(`/booking/${b.code}?t=${ticketToken(b.code)}`);
  await expect(page.getByRole("heading", { level: 1, name: /payment received/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /you.re in/i })).toHaveCount(0);
});

test("client cannot set the price: extra price fields are ignored", async ({ request }) => {
  const cat = event.categories.find((c) => c.remaining >= 2)!;
  const res = await createBooking(request, event, 2, {
    extraBody: { totalPaise: 1, pricePaise: 1, subtotalPaise: 1, amountPaise: 1, pricing: { totalPaise: 1 } },
  });
  expect(res.status(), await res.text()).toBe(201);
  const created: CreatedBooking = await res.json();
  const expected = await quoteTotal(request, event.id, { [cat.id]: 2 });
  expect(expected).toBeGreaterThan(1);
  expect(created.checkout.amountPaise).toBe(expected);
});

test("more runners than maxPerBooking is rejected with 422", async ({ request }) => {
  const res = await createBooking(request, event, event.maxPerBooking + 1);
  expect(res.status()).toBe(422);
  expect((await res.json()).error).toMatch(new RegExp(`up to ${event.maxPerBooking}`));
});

test("checkout callback with an invalid signature is rejected with 400", async ({ request }) => {
  const b = await book(request);
  const res = await request.post("/api/payments/verify", {
    data: { razorpay_order_id: b.checkout.orderId, razorpay_payment_id: "pay_e2eForged00001", razorpay_signature: "0".repeat(64) },
  });
  expect(res.status()).toBe(400);
  // Still payable: nothing was confirmed.
  expect((await request.get(`/api/tickets/${b.code}/qr.png?t=${ticketToken(b.code)}`)).status()).toBe(404);
});
