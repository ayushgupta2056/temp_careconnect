import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { ArrowLeft, CalendarDays, Check, Clock, MapPin, Navigation, ShieldCheck, Users } from "lucide-react";
import { Marquee, RouteDoodle } from "@/components/brand";
import { availabilityBadge, EventPoster } from "@/components/site/event-card";
import { Button } from "@/components/ui/button";
import { Container, Sticker } from "@/components/ui/misc";
import { formatINR } from "@/lib/money";
import { getPublicEventBySlug, type EventView } from "@/lib/services/events";
import { cn, dateParts, formatDistance, formatEventDate, formatEventTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata(props: PageProps<"/events/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const e = await getPublicEventBySlug(slug);
  if (!e) return { title: "Run not found" };
  const desc = `${e.tagline || e.title}: ${formatEventDate(e.startsAt, { year: "numeric" })}, ${e.venueName}. ${e.fromPricePaise !== null ? `From ${formatINR(e.fromPricePaise)}.` : ""}`;
  return {
    title: e.title,
    description: desc,
    alternates: { canonical: `/events/${e.slug}` },
    openGraph: { title: `${e.title} · Chal Dod`, description: desc, type: "website", url: `/events/${e.slug}` },
  };
}

function BookCta({ e, className }: { e: EventView; className?: string }) {
  const label =
    e.bookingState === "open" ? "Book now" : e.bookingState === "sold_out" ? "Sold out" : e.bookingState === "not_open" ? "Opening soon" : e.bookingState === "past" ? "Event over" : "Bookings closed";
  return e.bookable ? (
    <Button asChild size="lg" className={className}>
      <Link href={`/events/${e.slug}/book`}>{label} →</Link>
    </Button>
  ) : (
    <Button size="lg" variant="paper" disabled className={className}>
      {label}
    </Button>
  );
}

export default async function EventPage(props: PageProps<"/events/[slug]">) {
  const { slug } = await props.params;
  const e = await getPublicEventBySlug(slug);
  if (!e) notFound();
  const d = dateParts(e.startsAt);
  const badge = availabilityBadge(e);
  const maps = e.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${e.venueName} ${e.venueAddress}`)}`;

  return (
    <>
      <section className="grain relative border-b border-border/40 dark:border-white/10">
        <div className="absolute inset-x-0 top-0 h-72 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(212,255,58,.10),transparent)]" aria-hidden />
        <Container className="relative pb-12 pt-6 md:pb-16 md:pt-10">
          <Link href="/#runs" className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-bold hover:bg-muted">
            <ArrowLeft className="size-4" aria-hidden /> All runs
          </Link>
          <div className="mt-4 grid items-start gap-8 md:grid-cols-[1.1fr_1fr] md:gap-12">
            <div className="relative aspect-[16/11] overflow-hidden rounded-[18px] border border-white/10 bg-card md:order-2">
              <EventPoster e={e} priority meta={e.categories.map((c) => c.name).join(" · ")} sizes="(max-width: 768px) 100vw, 45vw" className="absolute inset-0" />
              {badge && (
                <Sticker tone={badge.tone} tilt={5} className="absolute right-3 top-3 text-xl">
                  {badge.label}
                </Sticker>
              )}
            </div>
            <div className="md:order-1">
              <div className="flex flex-wrap gap-2">
                <Sticker tone="volt" tilt={-2}>
                  <CalendarDays className="size-4" /> {d.weekday} {d.day} {d.month}
                </Sticker>
                <Sticker tone="paper">
                  <Clock className="size-4" /> {formatEventTime(e.startsAt)}
                </Sticker>
              </div>
              <h1 className="mt-5 text-[clamp(3.5rem,12vw,7.5rem)] leading-[0.85]">{e.title}</h1>
              {e.tagline && <p className="mt-4 text-xl font-medium">{e.tagline}</p>}
              <a href={maps} target="_blank" rel="noopener noreferrer" className="mt-6 flex items-start gap-3 rounded-[14px] border border-border/60 bg-card p-4 transition hover:border-volt dark:border-white/10">
                <MapPin className="mt-0.5 size-6 shrink-0" aria-hidden />
                <span>
                  <span className="block font-bold">{e.venueName}</span>
                  <span className="block text-muted-foreground">{e.venueAddress}</span>
                  <span className="mt-1 inline-flex items-center gap-1 text-sm font-bold underline underline-offset-4">
                    <Navigation className="size-4" aria-hidden /> Open in Google Maps
                  </span>
                </span>
              </a>
              <div className="mt-6 hidden items-center gap-5 md:flex">
                <BookCta e={e} />
                {e.fromPricePaise !== null && (
                  <p>
                    <span className="block text-xs font-bold uppercase tracking-wide text-muted-foreground">From</span>
                    <span className="font-display text-4xl leading-none">{formatINR(e.fromPricePaise)}</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        </Container>
      </section>

      <Marquee items={[e.title, "Chal Dod", ...e.categories.map((c) => c.name)]} tone="ink" />

      <Container className="grid gap-10 py-14 md:grid-cols-[1.4fr_1fr] md:py-20">
        <div className="flex min-w-0 flex-col gap-10">
          <section aria-labelledby="cats-title">
            <h2 id="cats-title" className="text-5xl md:text-6xl">Pick your distance</h2>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {e.categories.map((c) => {
                const soldOut = c.remaining === 0;
                return (
                  <li key={c.id} className={cn("relative overflow-hidden rounded-[18px] border border-border/60 bg-card p-5 transition hover:border-volt dark:border-white/10", soldOut && "opacity-60")}>
                    <p className="font-display text-7xl leading-none text-volt dark:[text-shadow:0_0_40px_rgba(212,255,58,.25)] [:root:not([data-theme=dark])_&]:text-foreground">{c.name}</p>
                    {c.distanceM && formatDistance(c.distanceM) !== c.name && <p className="font-bold">{formatDistance(c.distanceM)}</p>}
                    {c.description && <p className="mt-1 text-muted-foreground">{c.description}</p>}
                    <div className="mt-4 flex items-end justify-between">
                      <span className="font-display text-4xl">{formatINR(c.pricePaise)}</span>
                      <span className={cn("rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide", soldOut ? "bg-foreground text-background" : c.remaining <= 10 ? "bg-flare text-ink" : "bg-muted text-foreground")}>
                        {soldOut ? "Sold out" : e.showSpots ? (c.remaining <= 10 ? `Only ${c.remaining} left` : `${c.remaining} spots left`) : c.remaining <= 10 ? "Almost gone" : "Available"}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {e.description && (
            <section aria-labelledby="about-run">
              <h2 id="about-run" className="text-5xl md:text-6xl">About the run</h2>
              <div className="prose-cd mt-4 text-lg leading-relaxed [&_a]:font-bold [&_a]:underline [&_li]:ml-5 [&_ol]:list-decimal [&_p+p]:mt-4 [&_strong]:font-bold [&_ul]:list-disc">
                <ReactMarkdown>{e.description}</ReactMarkdown>
              </div>
            </section>
          )}

          {e.rules && (
            <section aria-labelledby="rules-title">
              <h2 id="rules-title" className="text-5xl md:text-6xl">Run rules</h2>
              <ol className="mt-5 flex flex-col gap-3">
                {e.rules.split("\n").filter(Boolean).map((r, i) => (
                  <li key={i} className="flex items-start gap-4 border-b border-border/40 py-4 dark:border-white/10">
                    <span className="font-display text-3xl leading-none text-volt [:root:not([data-theme=dark])_&]:text-foreground">{String(i + 1).padStart(2, "0")}</span>
                    <span className="pt-0.5">{r}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-6 md:sticky md:top-28 md:self-start">
          {e.includes.length > 0 && (
            <div className="rounded-[18px] border border-border/60 bg-card p-6 dark:border-white/10">
              <h2 className="text-4xl">What&apos;s included</h2>
              <ul className="mt-4 flex flex-col gap-2.5">
                {e.includes.map((x) => (
                  <li key={x} className="flex items-center gap-3 font-semibold">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-volt text-ink"><Check className="size-4" aria-hidden /></span>
                    {x}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="rounded-[18px] border border-border/60 bg-card p-6 dark:border-white/10">
            <h2 className="text-4xl">Good to know</h2>
            <ul className="mt-3 flex flex-col gap-2 text-muted-foreground">
              <li className="flex gap-2"><Users className="size-5 shrink-0" aria-hidden /> Book up to {e.maxPerBooking} people at once. One QR for the whole group.</li>
              <li className="flex gap-2"><ShieldCheck className="size-5 shrink-0" aria-hidden /> Secure payment via Razorpay (UPI, cards, netbanking).</li>
            </ul>
            {e.cancellationPolicy && (
              <>
                <h3 className="mt-5 text-2xl">Cancellation policy</h3>
                <p className="mt-1 text-sm">{e.cancellationPolicy}</p>
              </>
            )}
          </div>
          <RouteDoodle className="hidden w-full text-foreground md:block" />
        </aside>
      </Container>

      {/* Sticky mobile CTA */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-background/80 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl md:hidden">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0">
            <span className="block text-xs font-bold uppercase tracking-wide text-muted-foreground">{e.bookable && e.showSpots ? `${e.remaining} spots left · from` : "From"}</span>
            <span className="font-display text-3xl leading-none">{e.fromPricePaise !== null ? formatINR(e.fromPricePaise) : "TBA"}</span>
          </p>
          <BookCta e={e} className="shrink-0" />
        </div>
      </div>
      <div className="h-24 md:hidden" aria-hidden />
    </>
  );
}
