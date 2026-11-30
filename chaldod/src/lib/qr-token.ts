import { BOOKING_CODE_RE, hmacBase64Url, safeEqual } from "./crypto";

/**
 * QR payload format:  CHALDOD:v1:<bookingCode>.<sig>
 *   sig = base64url(HMAC-SHA256(QR_SECRET, "v1:" + bookingCode))
 * Raw readable data is never trusted: the scanner sends the whole string to the
 * server, which re-computes the signature before touching the database.
 */
export const QR_PREFIX = "CHALDOD:v1:";
const SIG_RE = /^[A-Za-z0-9_-]{43}$/;

export function signQrToken(bookingCode: string, secret: string): string {
  if (!BOOKING_CODE_RE.test(bookingCode)) throw new Error("Invalid booking code");
  return `${QR_PREFIX}${bookingCode}.${hmacBase64Url(secret, `v1:${bookingCode}`)}`;
}

export type QrParseResult =
  | { ok: true; bookingCode: string }
  | { ok: false; reason: "FORMAT" | "SIGNATURE" };

export function verifyQrToken(raw: string, secret: string): QrParseResult {
  const text = raw.trim();
  if (!text.startsWith(QR_PREFIX)) return { ok: false, reason: "FORMAT" };
  const body = text.slice(QR_PREFIX.length);
  const dot = body.lastIndexOf(".");
  if (dot < 0) return { ok: false, reason: "FORMAT" };
  const code = body.slice(0, dot);
  const sig = body.slice(dot + 1);
  if (!BOOKING_CODE_RE.test(code) || !SIG_RE.test(sig)) return { ok: false, reason: "FORMAT" };
  const expected = hmacBase64Url(secret, `v1:${code}`);
  if (!safeEqual(sig, expected)) return { ok: false, reason: "SIGNATURE" };
  return { ok: true, bookingCode: code };
}

/** Ticket-page access token: lets the booker (and only them) open their ticket via link. */
export function ticketAccessToken(bookingCode: string, secret: string): string {
  return hmacBase64Url(secret, `ticket:${bookingCode}`).slice(0, 32);
}

export function verifyTicketAccessToken(bookingCode: string, token: string, secret: string): boolean {
  return safeEqual(token, ticketAccessToken(bookingCode, secret));
}
