import { z } from "zod";
import { errorResponse, json, rateLimited, readJson } from "@/lib/api";
import { quote } from "@/lib/services/quote";

const body = z.object({ eventId: z.uuid(), counts: z.record(z.uuid(), z.number().int().min(0).max(50)) });

export async function POST(req: Request) {
  const limited = await rateLimited("quote", 60, 60_000);
  if (limited) return limited;
  try {
    const p = body.safeParse(await readJson(req));
    if (!p.success) return json({ error: "Invalid request." }, 422);
    const r = await quote(p.data.eventId, p.data.counts);
    return r.ok ? json({ pricing: r.pricing }) : json({ error: r.error }, 409);
  } catch (e) {
    return errorResponse(e);
  }
}
