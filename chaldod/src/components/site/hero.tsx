import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Ticket } from "lucide-react";
import { EventArt } from "@/components/brand";
import type { SiteContent } from "@/lib/content";
import { formatINR } from "@/lib/money";
import type { EventView } from "@/lib/services/events";
import { cn, formatEventDate, formatEventTime } from "@/lib/utils";

const GUJ = /[઀-૿]/;

/** Each line rises out of a mask; delays stagger the reveal (CSS only, no JS needed). */
function Line({ children, delay, className }: { children: React.ReactNode; delay: number; className?: string }) {
  return (
    <span className="block overflow-hidden pb-[0.04em]">
      <span className={cn("block motion-safe:animate-[rise_1s_cubic-bezier(.16,1,.3,1)_both]", className)} style={{ animationDelay: `${delay}s` }}>
        {children}
      </span>
    </span>
  );
}

function FadeUp({ children, delay, className }: { children: React.ReactNode; delay: number; className?: string }) {
  return (
    <div className={cn("motion-safe:animate-[fade-up_.8s_cubic-bezier(.16,1,.3,1)_both]", className)} style={{ animationDelay: `${delay}s` }}>
      {children}
    </div>
  );
}

function NextRunCard({ e }: { e: EventView }) {
  const pct = e.capacity ? Math.round(((e.seatsSold + e.seatsHeld) / e.capacity) * 100) : 0;
  return (
    <Link
      href={`/events/${e.slug}`}
      className="group relative flex items-stretch gap-4 overflow-hidden rounded-lg border border-white/15 bg-white/[0.07] p-3 text-paper backdrop-blur-md transition hover:border-white/35 hover:bg-white/[0.12]"
    >
      <div className="relative aspect-[4/5] w-20 shrink-0 overflow-hidden rounded-md">
        <EventArt title={e.title} accent={e.accent} seed={e.id} portrait />
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
        <p className="flex items-center gap-2 font-display text-sm tracking-[0.2em] text-paper/70">
          <span className="size-2 rounded-full bg-volt motion-safe:animate-[pulse-dot_2s_ease-in-out_infinite]" aria-hidden /> NEXT RUN
        </p>
        <p className="truncate font-display text-[1.9rem] leading-none">{e.title}</p>
        <p className="truncate text-sm text-paper/75">
          {formatEventDate(e.startsAt)} · {formatEventTime(e.startsAt)} · {e.venueName}
        </p>
        {e.bookingState === "open" && (
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/15" aria-hidden>
            <div className="h-full rounded-full bg-volt" style={{ width: `${Math.max(pct, 6)}%` }} />
          </div>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end justify-between">
        <span className="font-display text-3xl leading-none">{e.fromPricePaise !== null ? formatINR(e.fromPricePaise) : ""}</span>
        <span className="grid size-10 place-items-center rounded-full bg-paper text-ink transition group-hover:translate-x-0.5 group-hover:bg-volt" aria-hidden>
          <ArrowRight className="size-5" />
        </span>
      </div>
      <span className="sr-only">{e.remaining} spots left</span>
    </Link>
  );
}

export function Hero({ content, upcoming }: { content: SiteContent; upcoming: EventView[] }) {
  const next = upcoming.find((e) => e.bookable) ?? upcoming[0];
  const words = content.hero.headline.trim().split(/\s+/);
  const first = words.slice(0, -1).join(" ") || words[0];
  const last = words.length > 1 ? words[words.length - 1] : "";
  const img = content.hero.imageUrl;

  return (
    <section aria-labelledby="hero-title" className="relative isolate -mt-16 overflow-hidden bg-ink text-paper md:-mt-20">
      {/* Photo layer: slow cinematic push-in, graded black & white with a cool cast */}
      <div className="absolute inset-0 -z-10" aria-hidden>
        {img ? (
          <div className="absolute inset-0 will-change-transform motion-safe:animate-[kenburns_26s_ease-in-out_infinite_alternate]">
            <Image src={img} alt="" fill priority sizes="100vw" quality={70} className="object-cover object-center grayscale contrast-[1.15] brightness-[.62]" />
          </div>
        ) : (
          <div className="dot-grid absolute inset-0 opacity-30" />
        )}
        <div className="absolute inset-0 bg-brand opacity-35 mix-blend-color" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/55 to-ink/25" />
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-ink/80 to-transparent" />
      </div>
      <div className="grain pointer-events-none absolute inset-0 -z-10" aria-hidden />

      <div className="mx-auto flex min-h-[100svh] w-full max-w-6xl flex-col justify-end px-4 pb-10 pt-28 sm:px-6 md:grid md:grid-cols-[1.25fr_1fr] md:items-end md:gap-12 md:pb-16">
        <div className="relative">
          <FadeUp delay={0.05}>
            <p className="mb-4 flex items-center gap-3 font-display text-base tracking-[0.3em] text-paper/80 md:text-lg">
              <span className="h-px w-10 bg-volt" aria-hidden />
              {content.hero.eyebrow}
            </p>
          </FadeUp>

          <h1 id="hero-title" className="relative" aria-label={content.hero.headline}>
            <Line delay={0.15} className="text-[clamp(6rem,36vw,15rem)] leading-[0.8] tracking-[-0.01em]">
              {first}
            </Line>
            {last && (
              <Line
                delay={0.32}
                className={cn(
                  "-mt-[0.06em] leading-[0.95] text-volt",
                  GUJ.test(last) ? "font-guj text-[clamp(5.2rem,31vw,13rem)] font-extrabold [font-stretch:75%]" : "text-[clamp(6rem,36vw,15rem)]",
                )}
              >
                {last}
              </Line>
            )}
            {/* Route line that draws itself through the wordmark */}
            <svg viewBox="0 0 600 120" className="pointer-events-none absolute -bottom-2 left-0 w-[92%] max-w-xl text-paper" aria-hidden fill="none">
              <path
                d="M4 96 C 90 40, 150 118, 240 70 S 400 20, 470 64 S 560 96, 596 30"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="900"
                strokeDashoffset="900"
                className="motion-safe:animate-[draw_2.4s_cubic-bezier(.65,0,.35,1)_.9s_forwards] motion-reduce:[stroke-dashoffset:0]"
                opacity=".85"
              />
              <circle cx="596" cy="30" r="7" className="fill-volt motion-safe:animate-[fade-up_.4s_ease-out_3.1s_both]" />
            </svg>
          </h1>

          <FadeUp delay={0.55}>
            <p className="mt-8 max-w-md text-lg leading-relaxed text-paper/85 md:text-xl">{content.hero.subheadline}</p>
          </FadeUp>

          <FadeUp delay={0.7} className="mt-7 flex flex-wrap gap-3">
            <Link
              href={next?.bookable ? `/events/${next.slug}/book` : "#runs"}
              className="press inline-flex h-14 items-center gap-2 rounded-md bg-volt px-6 font-display text-2xl tracking-[0.06em] text-ink"
            >
              {content.hero.ctaLabel} <ArrowRight className="size-5" aria-hidden />
            </Link>
            <Link href="/my-booking" className="inline-flex h-14 items-center gap-2 rounded-md border border-white/30 px-5 font-display text-2xl tracking-[0.06em] text-paper transition hover:border-paper hover:bg-white/10">
              <Ticket className="size-5" aria-hidden /> My booking
            </Link>
          </FadeUp>
        </div>

        {next && (
          <FadeUp delay={0.9} className="mt-10 md:mt-0">
            <NextRunCard e={next} />
          </FadeUp>
        )}
      </div>

      <a href="#runs" className="absolute bottom-3 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-paper/60 [@media(min-height:740px)]:md:flex" aria-label="Scroll to upcoming runs">
        <span className="relative h-10 w-px overflow-hidden bg-white/20">
          <span className="absolute inset-x-0 top-0 h-1/2 bg-paper motion-safe:animate-[scroll-cue_1.6s_ease-in-out_infinite]" />
        </span>
      </a>
    </section>
  );
}
