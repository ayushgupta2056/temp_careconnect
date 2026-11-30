import { z } from "zod";
import { checkInAttendees, guardScan, json, readJson, ScanError } from "@/lib/scan";

export const dynamic = "force-dynamic";

const body = z.object({ bookingId: z.uuid(), eventId: z.uuid(), attendeeIds: z.array(z.uuid()).min(1).max(50) });

export async function POST(req: Request) {
  const raw = await readJson(req);
  const parsed = body.safeParse(raw);
  const g = await guardScan(parsed.success ? parsed.data.eventId : (raw as { eventId?: string } | null)?.eventId);
  if ("res" in g) return g.res;
  if (!parsed.success) return json({ error: "Bad request" }, 400);
  try {
    const { bookingId, eventId, attendeeIds } = parsed.data;
    return json(await checkInAttendees(g.session, bookingId, eventId, [...new Set(attendeeIds)]));
  } catch (e) {
    if (e instanceof ScanError) return json({ error: e.message }, e.status);
    throw e;
  }
}
