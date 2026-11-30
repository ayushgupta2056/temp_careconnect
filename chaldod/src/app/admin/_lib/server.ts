import "server-only";
import type { z } from "zod";
import type { SessionPayload } from "@/lib/auth/jwt";

export function actorOf(s: SessionPayload) {
  return `admin:${s.name || s.sub}`;
}

export function zodFieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = i.path.join(".") || "_";
    out[k] ??= i.message;
  }
  return out;
}

/** CSRF defence for cookie-authenticated route handlers (server actions get this from Next). */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // same-origin navigations / non-browser clients; cookie is SameSite=Lax anyway
  try {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function dbErrorMessage(e: unknown): string {
  const msg = e instanceof Error ? `${e.message} ${(e as { cause?: { message?: string } }).cause?.message ?? ""}` : String(e);
  if (/events_within_capacity|cat_within_capacity/.test(msg)) return "Capacity can't go below seats already held or sold.";
  if (/events_slug_unique|duplicate key.*slug/.test(msg)) return "That slug is already used by another event.";
  if (/profiles_email_unique|duplicate key.*email/.test(msg)) return "A profile with that email already exists.";
  if (/events_max_per_booking/.test(msg)) return "Max per booking must be between 1 and 50.";
  return "Something went wrong saving that. Try again.";
}
