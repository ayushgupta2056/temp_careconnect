import "server-only";
import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import type { DB } from "./index";
import * as s from "./schema";
import { env } from "../env";
import { DEFAULT_SETTINGS } from "../settings";
import { DEFAULT_CONTENT } from "../content";
import { DEFAULT_FORM_FIELDS } from "../form-schema";

/** Idempotent first-run setup: settings row, content, first admin, demo events. */
export async function bootstrap(db: DB) {
  await db.insert(s.settings).values({ id: 1, value: DEFAULT_SETTINGS }).onConflictDoNothing();
  await db.insert(s.siteContent).values({ key: "landing", value: DEFAULT_CONTENT }).onConflictDoNothing();

  const { email, password } = env.bootstrapAdmin;
  if (email && password) {
    const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(s.profiles).where(eq(s.profiles.role, "admin"));
    if (count === 0) {
      await db
        .insert(s.profiles)
        .values({ email: email.toLowerCase(), name: "Admin", passwordHash: await bcrypt.hash(password, 10), role: "admin" })
        .onConflictDoNothing();
    }
  }

  if (env.seedDemo) {
    const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(s.events);
    if (count === 0) await seedDemoEvents(db);
  }
}

function at(daysFromNow: number, hour: number, minute = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromNow);
  // times are IST (UTC+5:30)
  d.setUTCHours(hour - 5, minute - 30, 0, 0);
  return d;
}

const RULES = [
  "Report at the venue 30 minutes before flag-off for bib & warm-up.",
  "Carry your QR (email or My booking page). One QR checks in your whole group.",
  "Stay on the marked route and follow marshals' instructions.",
  "Headphones on low volume, one ear free.",
].join("\n");

const CANCELLATION = "Tickets are non-refundable within 48 hours of the event. Before that, email us your booking ID for a refund to the original payment method (Razorpay fees may be deducted). If we cancel the event, you get a full refund.";

/** DEMO data, clearly labelled. Replace from /admin with real events (see TODO-assets.md). */
export async function seedDemoEvents(db: DB) {
  const demo = [
    {
      slug: "sunrise-5k-demo",
      title: "Sunrise 5K",
      tagline: "Golden hour. Fresh legs. Chai at the finish.",
      status: "published" as const,
      startsAt: at(12, 6, 0),
      endsAt: at(12, 8, 0),
      accent: "volt",
      capacity: 150,
      cats: [
        { name: "3K", distanceM: 3000, pricePaise: 29900, capacity: 50, description: "Easy loop, walk-run friendly" },
        { name: "4K", distanceM: 4000, pricePaise: 34900, capacity: 50, description: "One extra lap for the curious" },
        { name: "5K", distanceM: 5000, pricePaise: 39900, capacity: 50, description: "The classic. Chase that PB" },
      ],
    },
    {
      slug: "night-run-demo",
      title: "Neon Night Run",
      tagline: "Glow paint, bass drops and city lights.",
      status: "published" as const,
      startsAt: at(26, 19, 30),
      endsAt: at(26, 21, 30),
      accent: "bubble",
      capacity: 200,
      cats: [
        { name: "3K", distanceM: 3000, pricePaise: 44900, capacity: 80, description: "Glow-up loop" },
        { name: "4K", distanceM: 4000, pricePaise: 49900, capacity: 60, description: "Extra lap under the lights" },
        { name: "5K", distanceM: 5000, pricePaise: 54900, capacity: 60, description: "Full neon route" },
      ],
    },
    {
      slug: "monsoon-miles-demo",
      title: "Monsoon Miles",
      tagline: "Rain or shine, we ran.",
      status: "completed" as const,
      startsAt: at(-45, 6, 30),
      endsAt: at(-45, 8, 30),
      accent: "sky",
      capacity: 120,
      cats: [
        { name: "3K", distanceM: 3000, pricePaise: 24900, capacity: 40, description: "" },
        { name: "4K", distanceM: 4000, pricePaise: 29900, capacity: 40, description: "" },
        { name: "5K", distanceM: 5000, pricePaise: 34900, capacity: 40, description: "" },
      ],
    },
  ];

  for (const e of demo) {
    const [ev] = await db
      .insert(s.events)
      .values({
        slug: e.slug,
        title: e.title,
        tagline: e.tagline,
        description: `**Demo event.** Replace this description from the admin panel.\n\n${e.tagline} Pick your distance, bring a friend, and we'll see you at the start line.`,
        status: e.status,
        startsAt: e.startsAt,
        endsAt: e.endsAt,
        venueName: "Venue to be announced",
        venueAddress: "Update the venue in /admin/events",
        mapsUrl: "https://maps.google.com/?q=India",
        city: "India",
        capacity: e.capacity,
        maxPerBooking: 6,
        bookingOpensAt: at(-60, 0),
        bookingClosesAt: new Date(e.startsAt.getTime() - 2 * 3600_000),
        includes: ["Timed run", "Finisher medal", "Hydration & fruit", "Post-run chai", "Group photo"],
        rules: RULES,
        cancellationPolicy: CANCELLATION,
        accent: e.accent,
        formVersion: 1,
      })
      .returning();
    await db.insert(s.eventFormSchemas).values({ eventId: ev.id, version: 1, fields: DEFAULT_FORM_FIELDS });
    await db.insert(s.runCategories).values(e.cats.map((c, i) => ({ ...c, eventId: ev.id, sortOrder: i })));
  }
}
