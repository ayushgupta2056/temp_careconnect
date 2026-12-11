import { createHmac } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as s } from "@/lib/db";
import { env } from "@/lib/env";
import { rateLimit } from "@/lib/rate-limit";

/** Records one anonymous page view. Never stores IPs; visitor is a salted one-way hash. */
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|headless|lighthouse|playwright|curl|wget|python|go-http/i;
const body = z.object({ path: z.string().max(300), ref: z.string().max(500).optional(), src: z.string().max(40).optional() });

function refHost(ref: string | undefined, self: string) {
  if (!ref) return "direct";
  try {
    const h = new URL(ref).hostname.replace(/^www\./, "");
    if (self && h === self) return null; // internal navigation
    if (/instagram/.test(h)) return "instagram";
    if (/whatsapp|wa\.me/.test(h)) return "whatsapp";
    if (/google\./.test(h)) return "google";
    if (/facebook|fb\./.test(h)) return "facebook";
    return h;
  } catch {
    return "direct";
  }
}

export async function POST(req: Request) {
  try {
    const ua = req.headers.get("user-agent") ?? "";
    if (!ua || BOT.test(ua)) return new Response(null, { status: 204 });
    const ip = (req.headers.get("x-forwarded-for")?.split(",")[0] ?? "").trim();
    if (!rateLimit(`track:${ip}`, 120, 60_000).ok) return new Response(null, { status: 204 });
    const p = body.safeParse(JSON.parse(await req.text()));
    if (!p.success) return new Response(null, { status: 204 });
    const path = p.data.path.split("?")[0];
    if (/^\/(admin|scan|api|pay)\b/.test(path)) return new Response(null, { status: 204 });
    const self = new URL(env.appUrl).hostname;
    const visitor = createHmac("sha256", env.sessionSecret).update(`${ip}|${ua}`).digest("base64url").slice(0, 22);
    const device = /iphone|android.*mobile|mobile/i.test(ua) ? "mobile" : /ipad|tablet|android/i.test(ua) ? "tablet" : "desktop";
    const cleanPath = path.replace(/\/booking\/[^/]+/, "/booking/[code]");
    const db = await getDb();
    // Same visitor + same page within 30s = one view (reloads, double renders).
    const recent = await db
      .select({ id: s.pageViews.id })
      .from(s.pageViews)
      .where(and(eq(s.pageViews.visitor, visitor), eq(s.pageViews.path, cleanPath), gt(s.pageViews.at, new Date(Date.now() - 30_000))))
      .limit(1);
    if (recent.length) return new Response(null, { status: 204 });
    const utm = p.data.src?.toLowerCase().replace(/[^a-z0-9_.-]/g, "");
    await db.insert(s.pageViews).values({
      path: cleanPath,
      visitor,
      referrer: utm || refHost(p.data.ref, self),
      device,
      country: req.headers.get("cf-ipcountry"),
    });
  } catch {
    /* tracking must never break the site */
  }
  return new Response(null, { status: 204 });
}
