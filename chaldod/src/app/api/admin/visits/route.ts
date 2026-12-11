import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/crypto";
import { AuthError, requireRole } from "@/lib/auth/session";

/** Visit stats. Auth: admin session, or `Authorization: Bearer <CRON_SECRET>` for reporting scripts. */
export async function GET(req: Request) {
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!(bearer && safeEqual(bearer, env.cronSecret))) {
    try {
      await requireRole("admin");
    } catch (e) {
      return Response.json({ error: "unauthorized" }, { status: e instanceof AuthError ? e.status : 401 });
    }
  }
  const days = Math.min(365, Math.max(1, Number(new URL(req.url).searchParams.get("days") ?? 30)));
  const since = sql`now() - make_interval(days => ${days})`;
  const db = await getDb();
  const q = async (s: ReturnType<typeof sql>): Promise<unknown> => db.execute(s);
  const rows = (r: unknown): Record<string, unknown>[] => (Array.isArray(r) ? r : ((r as { rows?: Record<string, unknown>[] }).rows ?? []));
  const [tot] = rows(await q(sql`select count(*)::int as views, count(distinct visitor)::int as visitors from page_views where at > ${since}`));
  const byDay = rows(await q(sql`select to_char(date_trunc('day', at at time zone 'Asia/Kolkata'), 'YYYY-MM-DD') as day, count(*)::int as views, count(distinct visitor)::int as visitors from page_views where at > ${since} group by 1 order by 1`));
  const pages = rows(await q(sql`select path, count(*)::int as views, count(distinct visitor)::int as visitors from page_views where at > ${since} group by 1 order by 2 desc limit 15`));
  const refs = rows(await q(sql`select coalesce(referrer,'internal') as source, count(distinct visitor)::int as visitors from page_views where at > ${since} and referrer is not null group by 1 order by 2 desc limit 10`));
  const devices = rows(await q(sql`select device, count(distinct visitor)::int as visitors from page_views where at > ${since} group by 1 order by 2 desc`));
  const [funnel] = rows(await q(sql`select
      count(distinct visitor) filter (where path like '/events/%' and path not like '%/book')::int as viewed_event,
      count(distinct visitor) filter (where path like '/events/%/book')::int as opened_booking,
      (select count(*)::int from bookings where status = 'confirmed' and created_at > ${since}) as confirmed_bookings
    from page_views where at > ${since}`));
  return Response.json({ days, ...tot, byDay, pages, sources: refs, devices, funnel }, { headers: { "Cache-Control": "no-store" } });
}
