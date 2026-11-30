import { errorResponse, json, rateLimited, readJson } from "@/lib/api";
import { createPendingBooking, startPayment } from "@/lib/services/bookings";

/**
 * Creates a pending booking (holding seats for 15 min) and opens a payment order.
 * The client sends ONLY eventId, attendee data and an idempotency key — never prices.
 */
export async function POST(req: Request) {
  const limited = await rateLimited("book", 12, 10 * 60_000);
  if (limited) return limited;
  try {
    const { bookingId, code } = await createPendingBooking(await readJson(req));
    const checkout = await startPayment(bookingId);
    return json({ bookingId, code, checkout }, 201);
  } catch (e) {
    return errorResponse(e);
  }
}
