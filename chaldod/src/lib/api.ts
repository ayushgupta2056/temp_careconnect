import "server-only";
import { BookingError } from "./services/bookings";
import { limitByIp } from "./rate-limit";

export function json(body: unknown, status = 200, headers?: HeadersInit) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export async function rateLimited(action: string, limit: number, windowMs: number) {
  const r = await limitByIp(action, limit, windowMs);
  return r.ok ? null : json({ error: "Too many attempts. Please wait a moment and try again." }, 429, { "Retry-After": String(r.retryAfterS) });
}

const STATUS: Record<BookingError["code"], number> = {
  NOT_FOUND: 404,
  NOT_BOOKABLE: 409,
  SOLD_OUT: 409,
  INVALID: 422,
  HOLD_EXPIRED: 410,
  BAD_STATE: 409,
  SIGNATURE: 400,
  PROVIDER: 502,
};

export function errorResponse(e: unknown) {
  if (e instanceof BookingError) return json({ error: e.message, code: e.code, fieldErrors: e.fieldErrors }, STATUS[e.code]);
  console.error("[api]", e);
  return json({ error: "Something went wrong on our side. Please try again." }, 500);
}

export async function readJson(req: Request, maxBytes = 64_000): Promise<unknown> {
  const text = await req.text();
  if (text.length > maxBytes) throw new BookingError("INVALID", "Request too large.");
  try {
    return JSON.parse(text);
  } catch {
    throw new BookingError("INVALID", "Invalid request.");
  }
}
