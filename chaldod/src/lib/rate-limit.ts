import "server-only";
import { headers } from "next/headers";

/**
 * Fixed-window in-memory rate limiter (per instance). Good enough for a single
 * Render instance; swap for Upstash/Redis if you scale horizontally.
 */
type Bucket = { count: number; resetAt: number };
const g = globalThis as unknown as { __cdRate?: Map<string, Bucket> };
const buckets = (g.__cdRate ??= new Map());

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
}

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterS: number } {
  const now = Date.now();
  if (buckets.size > 10_000) for (const [k, b] of buckets) if (b.resetAt < now) buckets.delete(k);
  const b = buckets.get(key);
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterS: 0 };
  }
  b.count++;
  return { ok: b.count <= limit, retryAfterS: Math.ceil((b.resetAt - now) / 1000) };
}

/** Convenience: limit by IP for a named action. */
export async function limitByIp(action: string, limit: number, windowMs: number) {
  if (process.env.DISABLE_RATE_LIMIT === "1") return { ok: true, retryAfterS: 0 };
  return rateLimit(`${action}:${await clientIp()}`, limit, windowMs);
}
