import { z } from "zod";

/**
 * Landing-page copy. Everything here is editable in /admin/content.
 * Defaults are deliberately generic: no invented facts about the community.
 * Anything marked demo must be replaced with real copy from /public/brand/about.md.
 */
export const contentSchema = z.object({
  hero: z.object({
    eyebrow: z.string().max(60),
    headline: z.string().max(80),
    subheadline: z.string().max(240),
    ctaLabel: z.string().max(30),
    imageUrl: z.string().max(500).nullable(),
  }),
  marquee: z.array(z.string().max(40)).max(12),
  about: z.object({
    title: z.string().max(80),
    body: z.string().max(2000),
    values: z.array(z.object({ title: z.string().max(40), body: z.string().max(200) })).max(6),
  }),
  stats: z.array(z.object({ label: z.string().max(30), value: z.number().int().min(0), suffix: z.string().max(6) })).max(4),
  faq: z.array(z.object({ q: z.string().max(160), a: z.string().max(1200) })).max(20),
  instagram: z.object({ handle: z.string().max(40), url: z.string().url(), blurb: z.string().max(200) }),
  contact: z.object({ email: z.string().max(120), phone: z.string().max(30), city: z.string().max(60) }),
  isDemo: z.boolean(),
});

export type SiteContent = z.infer<typeof contentSchema>;

export const DEFAULT_CONTENT: SiteContent = {
  hero: {
    eyebrow: "Vadodara · Est. 2026",
    headline: "Chal દોડ",
    subheadline: "Vadodara's social run club. Run 3K, 5K or 10K at your own pace, then stay for dosas, cookies, music and the people.",
    ctaLabel: "Book the next run",
    imageUrl: "/brand/photos/10k-run.jpg",
  },
  marquee: ["Chal દોડ", "Vadodara", "Run together", "Every pace", "Sunday mornings", "3K · 5K · 10K"],
  about: {
    title: "Less excuses. More movement.",
    body: "In a city known for its food culture and laid-back pace, Chal Dod gets Vadodara moving: one run at a time. Beginner-friendly 3Ks, 5Ks and our first 10K, run with crews from every corner of the city and finished with something worth showing up for: unlimited dosas, molten cookies, medals and music.\n\n[Replace with the full Chal Dod story from /public/brand/about.md]",
    values: [
      { title: "Every pace", body: "Run, jog or walk. First 3K or a new PB, nobody runs alone." },
      { title: "Show up", body: "Sunday mornings beat Sunday sleep-ins. Cross the line, flex the medal." },
      { title: "Run & hang", body: "Every run ends with a party: dosas, cookies, games and good company." },
    ],
  },
  stats: [
    { label: "Runners showed up", value: 5000, suffix: "+" },
    { label: "Girls at one run", value: 300, suffix: "+" },
    { label: "Longest run (KM)", value: 10, suffix: "" },
  ],
  faq: [
    { q: "I've never run before. Can I join?", a: "Yes. Most of our runs are beginner-friendly 3K or 5K: run, jog or walk at your own pace. Every run has a sweep at the back." },
    { q: "What do I get with my ticket?", a: "Each event page lists exactly what's included: medals, food, drinks, games or after-party." },
    { q: "Can I cancel or transfer my spot?", a: "See the cancellation policy on each event page. To transfer, email us your booking ID and the new runner's details." },
    { q: "How do I check in?", a: "Show the QR from your confirmation email or the My booking page at the venue. One QR checks in your whole group." },
    { q: "Is my payment safe?", a: "Payments are processed by Razorpay (UPI, cards, netbanking). We never see or store your card or UPI details." },
  ],
  instagram: { handle: "@chal.dod", url: "https://www.instagram.com/chal.dod/", blurb: "Run drops, registration links and the photos from every run. Follow so you never miss a slot." },
  contact: { email: "hello@chaldod.example", phone: "", city: "Vadodara, Gujarat" },
  isDemo: true,
};
