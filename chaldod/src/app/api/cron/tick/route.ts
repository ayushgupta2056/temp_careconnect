import type { NextRequest } from "next/server";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/crypto";
import { releaseExpiredHolds } from "@/lib/services/bookings";
import { processOutbox } from "@/lib/email/outbox";
import { sweepMissingConfirmations } from "@/lib/email/confirmation";

export const dynamic = "force-dynamic";

function authorised(req: NextRequest): boolean {
  const header = req.headers.get("authorization") ?? "";
  const bearer = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const key = bearer || req.nextUrl.searchParams.get("key") || "";
  return !!key && safeEqual(key, env.cronSecret);
}

async function tick(req: NextRequest) {
  if (!authorised(req)) return Response.json({ error: "unauthorised" }, { status: 401 });
  const started = Date.now();
  const result: Record<string, unknown> = {};
  try {
    result.releasedHolds = await releaseExpiredHolds();
  } catch (e) {
    console.error("[cron] releaseExpiredHolds failed", e);
    result.releasedHolds = "error";
  }
  try {
    result.confirmationsRequeued = await sweepMissingConfirmations(10);
  } catch (e) {
    console.error("[cron] sweepMissingConfirmations failed", e);
    result.confirmationsRequeued = "error";
  }
  try {
    result.outbox = await processOutbox(20);
  } catch (e) {
    console.error("[cron] processOutbox failed", e);
    result.outbox = "error";
  }
  return Response.json({ ok: true, ...result, ms: Date.now() - started }, { headers: { "Cache-Control": "no-store" } });
}

export const GET = tick;
export const POST = tick;
