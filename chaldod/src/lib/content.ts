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
    eyebrow: "@chal.dod · run club",
    headline: "Chal, Dod.",
    subheadline: "Lace up and come run with us. Community runs for every pace: book your spot in under a minute.",
    ctaLabel: "Upcoming runs",
    imageUrl: null,
  },
  marquee: ["Chal Dod", "Run", "Sweat", "Repeat", "Every pace welcome", "Show up"],
  about: {
    title: "Run together. Go further.",
    body: "Replace this with the Chal Dod story from /public/brand/about.md: how the club started, who runs with you, and what a run day feels like.",
    values: [
      { title: "Every pace", body: "From first 3K to PB chasers: nobody runs alone." },
      { title: "Show up", body: "Consistency beats intensity. See you at the start line." },
      { title: "Good vibes", body: "Post-run chai, music and new friends." },
    ],
  },
  stats: [
    { label: "Runners", value: 0, suffix: "+" },
    { label: "Runs held", value: 0, suffix: "" },
    { label: "KM covered", value: 0, suffix: "" },
  ],
  faq: [
    { q: "I've never run 5K. Can I join?", a: "Yes. Pick the 3K, go at your own pace, walk when you need to. Every run has a sweep runner at the back." },
    { q: "What do I get with my ticket?", a: "Each event page lists exactly what's included." },
    { q: "Can I cancel or transfer my spot?", a: "See the cancellation policy on each event page. Transfers: email us your booking ID and the new runner's details." },
    { q: "How do I check in?", a: "Show the QR code from your confirmation email or the My booking page at the venue. One QR covers your whole group." },
    { q: "Is my payment safe?", a: "Payments are processed by Razorpay. We never see or store your card or UPI details." },
  ],
  instagram: { handle: "@chal.dod", url: "https://www.instagram.com/chal.dod/", blurb: "Run photos, route drops and next-run announcements. Follow along." },
  contact: { email: "hello@chaldod.example", phone: "", city: "India" },
  isDemo: true,
};
