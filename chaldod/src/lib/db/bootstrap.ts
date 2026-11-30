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

/** Fixed IST wall-clock time → Date. */
function ist(date: string, time: string) {
  return new Date(`${date}T${time}:00+05:30`);
}
function at(daysFromNow: number, hour: number, minute = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromNow);
  d.setUTCHours(hour - 5, minute - 30, 0, 0);
  return d;
}

const RULES = [
  "Report at the venue 30 minutes before flag-off for check-in & warm-up.",
  "Carry your QR (email or My booking page). One QR checks in your whole group.",
  "Run, jog or walk: stay on the marked route and follow the marshals.",
  "Headphones on low volume, one ear free. Look out for each other.",
].join("\n");

const CANCELLATION = "Tickets are non-refundable within 48 hours of the run. Before that, email us your booking ID for a refund to the original payment method (Razorpay fees may be deducted). If we cancel or reschedule, you get a full refund.";

/**
 * Seed events. Details marked VERIFY come from @chal.dod Instagram posts and must be
 * confirmed by the club; anything marked PLACEHOLDER is invented and must be replaced
 * (see TODO-assets.md).
 */
export async function seedDemoEvents(db: DB) {
  const now = Date.now();
  const beerStart = ist("2026-12-13", "06:30");
  const upcomingBeer = beerStart.getTime() > now;
  const demo = [
    {
      slug: "beer-run-1331-social",
      title: "3KMS Before Mugs",
      tagline: "Vadodara's first-ever Beer Run, with 1331 Social. Run, play, party.",
      description: "**#BreakingTheRules (legally).** Vadodara, it's time to break the routine and bend the rules. A morning full of running, games, music, good brews and unexpected surprises, hosted with **1331 Social**.\n\n**Event flow**\n\n1. Warm-up\n2. 3KM run\n3. Arcade games\n4. Afro beer party\n\nBring your crew. Bring your energy. Limited to 400 participants.",
      status: "published" as const,
      startsAt: upcomingBeer ? beerStart : at(12, 6, 30),
      endsAt: upcomingBeer ? ist("2026-12-13", "08:30") : at(12, 8, 30),
      venueName: "1331 Social",
      venueAddress: "Vadodara, Gujarat (VERIFY exact address)",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=1331+Social+Vadodara",
      accent: "flare",
      capacity: 400,
      includes: ["Guided warm-up", "3KM run", "Arcade games", "Afro beer party (21+, ID required)"],
      cats: [{ name: "3K", distanceM: 3000, pricePaise: 20000, capacity: 400, description: "The run before the mugs" }],
    },
    {
      slug: "medal-run",
      title: "Medal Run",
      tagline: "Not just the top 200. This time, every runner gets a medal.",
      description: "Usually you have to spend ₹1,500+ to earn a marathon medal. At Chal Dod you don't. A brand-new medal design, a Sunday made productive, and a medal to flex while your friends are still asleep.\n\n_PLACEHOLDER date and prices: update in /admin/events._",
      status: "published" as const,
      startsAt: at(27, 6, 30),
      endsAt: at(27, 8, 30),
      venueName: "Venue to be announced",
      venueAddress: "Vadodara, Gujarat",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Vadodara",
      accent: "volt",
      capacity: 300,
      includes: ["Finisher medal for every runner", "Timed route", "Hydration", "Group photo"],
      cats: [
        { name: "3K", distanceM: 3000, pricePaise: 29900, capacity: 150, description: "Beginner-friendly loop" },
        { name: "5K", distanceM: 5000, pricePaise: 34900, capacity: 150, description: "The classic distance" },
      ],
    },
    {
      slug: "molten-cookie-run",
      title: "Molten Cookie Run",
      tagline: "Run & eat molten cookie, with The Cookie Co.",
      status: "completed" as const,
      startsAt: ist("2026-11-22", "06:30"),
      accent: "bubble",
      cats: [{ name: "3K", distanceM: 3000, pricePaise: 0, capacity: 50, description: "" }],
    },
    {
      slug: "first-10k",
      title: "Our First 10K",
      tagline: "10KM? We smashed it.",
      status: "completed" as const,
      startsAt: ist("2026-11-15", "06:00"),
      accent: "volt",
      cats: [{ name: "10K", distanceM: 10000, pricePaise: 0, capacity: 200, description: "" }],
    },
    {
      slug: "run-for-unity",
      title: "Run for Unity",
      tagline: "With Vadodara City Police at Navlakhi Ground.",
      status: "completed" as const,
      startsAt: ist("2026-10-31", "06:30"),
      venueName: "Navlakhi Ground",
      accent: "sky",
      cats: [{ name: "Unity Run", distanceM: null, pricePaise: 0, capacity: 500, description: "" }],
    },
    {
      slug: "dosa-run",
      title: "Dosa Run",
      tagline: "Good miles, crispy dosas. With 22nd Parallel.",
      status: "completed" as const,
      startsAt: ist("2026-10-25", "06:30"),
      venueName: "22nd Parallel",
      accent: "flare",
      cats: [
        { name: "3K", distanceM: 3000, pricePaise: 0, capacity: 30, description: "" },
        { name: "5K", distanceM: 5000, pricePaise: 0, capacity: 30, description: "" },
      ],
    },
  ];

  for (const e of demo) {
    const capacity = "capacity" in e && e.capacity ? e.capacity : e.cats.reduce((n, c) => n + c.capacity, 0);
    const [ev] = await db
      .insert(s.events)
      .values({
        slug: e.slug,
        title: e.title,
        tagline: e.tagline,
        description: "description" in e && e.description ? e.description : `${e.tagline}`,
        status: e.status,
        startsAt: e.startsAt,
        endsAt: "endsAt" in e ? e.endsAt : null,
        venueName: "venueName" in e && e.venueName ? e.venueName : "Vadodara",
        venueAddress: "venueAddress" in e && e.venueAddress ? e.venueAddress : "Vadodara, Gujarat",
        mapsUrl: "mapsUrl" in e && e.mapsUrl ? e.mapsUrl : null,
        city: "Vadodara",
        capacity,
        maxPerBooking: 6,
        bookingOpensAt: new Date(now - 30 * 86400_000),
        bookingClosesAt: new Date(e.startsAt.getTime() - 2 * 3600_000),
        includes: "includes" in e && e.includes ? e.includes : [],
        rules: RULES,
        cancellationPolicy: CANCELLATION,
        accent: e.accent,
        formVersion: 1,
      })
      .returning();
    await db.insert(s.eventFormSchemas).values({ eventId: ev.id, version: 1, fields: DEFAULT_FORM_FIELDS });
    await db.insert(s.runCategories).values(e.cats.map((c, i) => ({ ...c, eventId: ev.id, sortOrder: i })));
  }

  const photos = [
    { url: "/brand/photos/10k-run.jpg", alt: "Runners on an open road during the Chal Dod 10K", caption: "Our first 10K", width: 720, height: 760 },
    { url: "/brand/photos/10k-run-2.jpg", alt: "Three runners giving thumbs up mid-run", caption: "10K smiles", width: 720, height: 600 },
    { url: "/brand/photos/cookie-run-1.jpg", alt: "Runners on a city street at the Molten Cookie Run", caption: "Molten Cookie Run", width: 720, height: 360 },
    { url: "/brand/photos/cookie-run-2.jpg", alt: "Runners posing with cookies after the run", caption: "Run & eat", width: 720, height: 370 },
  ];
  await db.insert(s.galleryImages).values(photos.map((p, i) => ({ ...p, sortOrder: i })));
}
