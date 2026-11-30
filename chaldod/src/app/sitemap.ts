import type { MetadataRoute } from "next";
import { listPastEvents, listUpcomingEvents } from "@/lib/services/events";

// Reads published events from the database on every request.
export const dynamic = "force-dynamic";

const BASE = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000").replace(/\/$/, "");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const pages: MetadataRoute.Sitemap = [
    { url: `${BASE}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${BASE}/my-booking`, changeFrequency: "yearly", priority: 0.3 },
    ...["/contact", "/terms", "/privacy", "/refunds"].map((p) => ({ url: `${BASE}${p}`, changeFrequency: "yearly" as const, priority: 0.2 })),
  ];
  try {
    const [upcoming, past] = await Promise.all([listUpcomingEvents(), listPastEvents(100)]);
    const seen = new Set<string>();
    for (const e of [...upcoming, ...past]) {
      if (seen.has(e.slug)) continue;
      seen.add(e.slug);
      const upcomingEvent = e.startsAt >= now;
      pages.push({
        url: `${BASE}/events/${e.slug}`,
        lastModified: e.updatedAt,
        changeFrequency: upcomingEvent ? "daily" : "yearly",
        priority: upcomingEvent ? 0.9 : 0.5,
      });
    }
  } catch (err) {
    // Never fail the sitemap: fall back to the static pages if the DB is unavailable.
    console.error("[sitemap] could not load events", err);
  }
  return pages;
}
