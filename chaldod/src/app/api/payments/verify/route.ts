import { z } from "zod";
import { errorResponse, json, rateLimited, readJson } from "@/lib/api";
import { env } from "@/lib/env";
import { ticketAccessToken } from "@/lib/qr-token";
import { confirmFromCheckout } from "@/lib/services/bookings";

const body = z.object({
  razorpay_order_id: z.string().min(6).max(64),
  razorpay_payment_id: z.string().min(6).max(64),
  razorpay_signature: z.string().length(64),
});

/** Checkout success callback: verifies the HMAC signature server-side, then confirms. */
export async function POST(req: Request) {
  const limited = await rateLimited("verify", 30, 10 * 60_000);
  if (limited) return limited;
  try {
    const p = body.safeParse(await readJson(req));
    if (!p.success) return json({ error: "Invalid payment response." }, 422);
    const r = await confirmFromCheckout({ orderId: p.data.razorpay_order_id, paymentId: p.data.razorpay_payment_id, signature: p.data.razorpay_signature });
    const t = ticketAccessToken(r.code, env.ticketSecret);
    return json({ status: r.status, code: r.code, redirect: `/booking/${r.code}?t=${t}&new=1` });
  } catch (e) {
    return errorResponse(e);
  }
}
