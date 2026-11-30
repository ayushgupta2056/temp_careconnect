import { processWebhook } from "@/lib/services/bookings";

/**
 * Razorpay webhook (payment.captured, payment.failed, order.paid) — the final source of truth.
 * Signature is verified against the RAW body, so we must read text() before parsing.
 * Returns 2xx for processed AND duplicate events; non-2xx makes Razorpay retry.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 1_000_000) return Response.json({ error: "too large" }, { status: 413 });
  try {
    const r = await processWebhook(raw, req.headers.get("x-razorpay-signature"), req.headers.get("x-razorpay-event-id"));
    return Response.json(r.body, { status: r.status });
  } catch (e) {
    console.error("[webhook] processing failed — Razorpay will retry", e);
    return Response.json({ error: "processing failed" }, { status: 500 });
  }
}
