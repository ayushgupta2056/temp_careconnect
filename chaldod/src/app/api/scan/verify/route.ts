import { z } from "zod";
import { guardScan, json, readJson, verifyScan } from "@/lib/scan";

export const dynamic = "force-dynamic";

const body = z.object({ token: z.string().min(1).max(512), eventId: z.uuid() });

export async function POST(req: Request) {
  const raw = await readJson(req);
  const parsed = body.safeParse(raw);
  const g = await guardScan(parsed.success ? parsed.data.eventId : (raw as { eventId?: string } | null)?.eventId);
  if ("res" in g) return g.res;
  if (!parsed.success) return json({ error: "Bad request" }, 400);
  return json(await verifyScan(parsed.data.token, parsed.data.eventId));
}
