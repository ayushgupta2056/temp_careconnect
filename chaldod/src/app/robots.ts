import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

const BASE = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000").replace(/\/$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/scan", "/api", "/booking", "/pay"],
    },
    sitemap: `${BASE}/sitemap.xml`,
  };
}
