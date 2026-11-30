import "server-only";

/**
 * Called exactly once, right after a booking transitions to `confirmed`
 * (from the verified checkout signature or the verified webhook).
 * Responsibility: queue + send the confirmation email (with QR) via the outbox.
 * Must never throw for transient email errors — the outbox retries.
 */
export async function onBookingConfirmed(bookingId: string): Promise<void> {
  const { sendConfirmationEmail } = await import("./confirmation");
  await sendConfirmationEmail(bookingId);
}
