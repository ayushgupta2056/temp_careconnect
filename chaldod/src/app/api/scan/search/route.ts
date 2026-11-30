import type { NextRequest } from "next/server";
import { guardScan, json, searchAttendees } from "@/lib/scan";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const eventId = req.nextUrl.searchParams.get("eventId");
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 60);
  const g = await guardScan(eventId);
  if ("res" in g) return g.res;
  if (q.length < 2) return json({ results: [] });
  return json({ results: await searchAttendees(eventId!, q) });
}
