import type { NextRequest } from "next/server";
import { eventStats, guardScan, json } from "@/lib/scan";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const eventId = req.nextUrl.searchParams.get("eventId");
  const g = await guardScan(eventId);
  if ("res" in g) return g.res;
  return json(await eventStats(eventId!));
}
