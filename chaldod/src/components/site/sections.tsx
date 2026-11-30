import Image from "next/image";
import Link from "next/link";
import { CalendarHeart, Footprints, Plus, Sparkles, Users } from "lucide-react";
import { EventArt, InstagramIcon, Star } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Container, EmptyState, SectionHeading, Sticker } from "@/components/ui/misc";
import type { SiteContent } from "@/lib/content";
import type { EventView } from "@/lib/services/events";
import { formatEventDate } from "@/lib/utils";
import { EventCard } from "./event-card";
import { Gallery, type GalleryItem } from "./gallery";
import { CountUp, Reveal } from "./motion";

export function UpcomingRuns({ events }: { events: EventView[] }) {
  return (
    <section id="runs" aria-labelledby="runs-title" className="scroll-mt-24 py-20 md:py-28">
      <Container>
        <SectionHeading kicker="Pick your distance" title={<span id="runs-title">Upcoming runs</span>}>
          <Sticker tone="volt" className="self-start border-transparent md:self-auto">{events.length} {events.length === 1 ? "run" : "runs"} open</Sticker>
        </SectionHeading>
        {events.length === 0 ? (
          <EmptyState
            icon={<CalendarHeart className="size-8" />}
            title="Next run dropping soon"
            body="No runs are open for booking right now. Follow us on Instagram to catch the next drop first."
            action={
              <Button asChild variant="bubble">
                <a href="https://www.instagram.com/chal.dod/" target="_blank" rel="noopener noreferrer">Follow @chal.dod</a>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-8 md:grid-cols-2">
            {events.map((e, i) => (
              <Reveal key={e.id} delay={i * 0.06}>
                <EventCard e={e} index={i} />
              </Reveal>
            ))}
          </div>
        )}
      </Container>
    </section>
  );
}

const VALUE_ICONS = [Footprints, Users, Sparkles];

export function About({ content }: { content: SiteContent }) {
  const stats = content.stats.filter((s) => s.value > 0);
  return (
    <section id="about" aria-labelledby="about-title" className="scroll-mt-24 border-y border-border/40 bg-muted/50 py-20 md:py-28 dark:border-white/10">
      <Container>
        <div className="grid gap-6 md:grid-cols-6">
          <Reveal className="md:col-span-4">
            <div className="h-full rounded-[14px] border border-border/60 bg-card p-6 md:p-10 dark:border-white/10">
              <p className="flex items-center gap-3 font-display text-lg tracking-[0.2em] text-muted-foreground"><span aria-hidden className="h-0.5 w-8 bg-volt" />The club</p>
              <h2 id="about-title" className="mt-2 text-5xl md:text-7xl">{content.about.title}</h2>
              <p className="mt-5 whitespace-pre-line text-lg leading-relaxed">{content.about.body}</p>
            </div>
          </Reveal>
          <Reveal className="md:col-span-2" delay={0.08}>
            <div className="relative flex h-full min-h-56 flex-col justify-between overflow-hidden rounded-[14px] bg-volt p-6 text-ink">
              <Star className="absolute -right-8 -top-8 size-40 opacity-10" />
              <p className="font-display text-lg tracking-[0.25em] text-ink/70">Motto</p>
              <p className="font-display text-6xl leading-[0.85]">ONE RUN<br />AT A<br />TIME.</p>
            </div>
          </Reveal>
          {content.about.values.map((v, i) => {
            const Icon = VALUE_ICONS[i % VALUE_ICONS.length];
            return (
              <Reveal key={v.title} className="md:col-span-2" delay={0.05 * i}>
                <div className="group h-full rounded-[14px] border border-border/60 bg-card p-6 transition hover:border-volt dark:border-white/10">
                  <div className="flex items-start justify-between">
                    <span className="font-display text-6xl leading-none text-volt">{String(i + 1).padStart(2, "0")}</span>
                    <Icon className="size-7 text-muted-foreground transition group-hover:text-volt" aria-hidden />
                  </div>
                  <h3 className="mt-6 text-4xl">{v.title}</h3>
                  <p className="mt-2 text-muted-foreground">{v.body}</p>
                </div>
              </Reveal>
            );
          })}
          {stats.length > 0 && (
            <div className="grid gap-6 sm:grid-cols-3 md:col-span-6">
              {stats.map((st, i) => (
                <Reveal key={st.label} delay={0.06 * i}>
                  <div className="rounded-[14px] border border-white/10 bg-ink p-6 text-paper">
                    <p className="font-display text-7xl leading-none text-volt md:text-8xl">
                      <CountUp value={st.value} suffix={st.suffix} />
                    </p>
                    <p className="mt-3 font-display text-xl tracking-[0.2em] text-paper/70">{st.label}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}

export function PastRuns({ events, gallery }: { events: EventView[]; gallery: GalleryItem[] }) {
  if (!events.length && !gallery.length) return null;
  return (
    <section id="gallery" aria-labelledby="gallery-title" className="scroll-mt-24 py-20 md:py-28">
      <Container>
        <SectionHeading kicker="Been there, ran that" title={<span id="gallery-title">Past runs</span>} />
        {events.length > 0 && (
          <ul className="-mx-4 mb-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6" aria-label="Past events">
            {events.map((e, i) => (
              <li key={e.id} className="w-60 shrink-0 snap-start">
                <div className="overflow-hidden rounded-[14px] border border-border/60 bg-card dark:border-white/10">
                  <div className="aspect-[4/5]">
                    <EventArt title={e.title} accent={e.accent} seed={e.id} portrait meta={formatEventDate(e.startsAt, { year: "numeric", weekday: undefined }).toUpperCase()} />
                  </div>
                  <div className="p-4">
                    <p className="font-display text-3xl leading-none">{e.title}</p>
                    <p className="mt-1 text-sm font-semibold text-muted-foreground">{formatEventDate(e.startsAt, { year: "numeric" })}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        {gallery.length > 0 ? (
          <Gallery items={gallery} />
        ) : (
          <p className="inline-block rounded-md border border-border/60 bg-card px-4 py-2 font-semibold">Run photos are on their way. Tag <a className="underline" href="https://www.instagram.com/chal.dod/" target="_blank" rel="noopener noreferrer">@chal.dod</a> in yours.</p>
        )}
      </Container>
    </section>
  );
}

export function InstagramCta({ content }: { content: SiteContent }) {
  return (
    <section aria-labelledby="ig-title" className="py-10">
      <Container>
        <Reveal>
          <div className="grain relative overflow-hidden rounded-[14px] border border-white/10 bg-[#0d0d0f] p-8 text-paper md:p-14">
            <svg viewBox="0 0 600 200" className="pointer-events-none absolute -right-10 bottom-0 w-[120%] max-w-3xl text-volt/40" aria-hidden fill="none"><path d="M0 180 C 120 60, 220 200, 330 110 S 520 20, 600 80" stroke="currentColor" strokeWidth="3" strokeDasharray="2 14" strokeLinecap="round" /></svg>
            <div className="relative grid items-center gap-8 md:grid-cols-[1.5fr_1fr]">
              <div>
                <Sticker tone="volt" className="border-transparent"><InstagramIcon className="size-4" /> Instagram</Sticker>
                <h2 id="ig-title" className="mt-4 text-6xl md:text-8xl">Follow {content.instagram.handle}</h2>
                <p className="mt-3 max-w-lg text-lg text-paper/75">{content.instagram.blurb}</p>
              </div>
              <div className="flex md:justify-end">
                <Button asChild size="lg">
                  <a href={content.instagram.url} target="_blank" rel="noopener noreferrer">
                    <InstagramIcon /> Open Instagram
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}

export function Faq({ content }: { content: SiteContent }) {
  if (!content.faq.length) return null;
  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-24 py-20 md:py-28">
      <Container className="max-w-4xl">
        <SectionHeading kicker="Before you lace up" title={<span id="faq-title">FAQ</span>} />
        <div className="flex flex-col gap-4">
          {content.faq.map((f, i) => (
            <details key={i} className="group rounded-[14px] border border-border/60 bg-card transition open:border-volt dark:border-white/10 dark:open:border-volt [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 text-xl font-bold md:text-2xl">
                {f.q}
                <span className="grid size-10 shrink-0 place-items-center rounded-full border border-border/60 transition group-open:rotate-45 group-open:border-volt group-open:bg-volt group-open:text-ink dark:border-white/20" aria-hidden>
                  <Plus className="size-5" />
                </span>
              </summary>
              <p className="whitespace-pre-line px-5 pb-6 text-lg text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
        <p className="mt-8 text-center text-muted-foreground">
          Still stuck? <Link className="font-bold underline" href={`mailto:${content.contact.email}`}>Email us</Link>
        </p>
      </Container>
    </section>
  );
}

/** Full-bleed photo manifesto; words light up on scroll (CSS scroll timeline, static fallback). */
export function Manifesto({ content }: { content: SiteContent }) {
  const runners = content.stats.find((s) => /runner/i.test(s.label));
  const text = `Less excuses. More movement. ${runners && runners.value > 0 ? `${runners.value.toLocaleString("en-IN")}${runners.suffix} people have shown up to run with us.` : "Every pace. Every Sunday."} See you at the start line.`;
  const highlight = new Set(["movement.", "start", "line.", runners ? `${runners.value.toLocaleString("en-IN")}${runners.suffix}` : ""]);
  return (
    <section aria-label="Manifesto" className="relative isolate overflow-hidden bg-ink py-28 text-paper md:py-40">
      <div className="absolute inset-0 -z-10" aria-hidden>
        <Image src="/brand/photos/10k-run-2.jpg" alt="" fill sizes="100vw" className="object-cover object-center opacity-30 grayscale" />
        <div className="absolute inset-0 bg-gradient-to-b from-ink via-ink/70 to-ink" />
      </div>
      <Container>
        <p className="mb-8 flex items-center gap-3 font-display text-lg tracking-[0.25em] text-paper/60">
          <span aria-hidden className="h-0.5 w-8 bg-volt" />
          Why we run
        </p>
        <p className="scroll-fill max-w-4xl font-display text-[clamp(3rem,13vw,7.5rem)] leading-[0.92] tracking-[0.005em]">
          {text.split(" ").map((w, i) => (
            <span key={i} className={highlight.has(w) ? "hl text-volt" : undefined}>
              {w}{" "}
            </span>
          ))}
        </p>
      </Container>
    </section>
  );
}
