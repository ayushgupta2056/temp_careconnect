import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Clock, MapPin } from "lucide-react";
import { EventArt } from "@/components/brand";
import { Sticker } from "@/components/ui/misc";
import type { EventView } from "@/lib/services/events";
import { formatINR } from "@/lib/money";
import { cn, dateParts, formatEventDate, formatEventTime } from "@/lib/utils";

export function availabilityBadge(e: Pick<EventView, "remaining" | "capacity" | "bookingState">) {
  if (e.bookingState === "past") return { label: "Completed", tone: "paper" as const };
  if (e.bookingState === "sold_out") return { label: "Sold out", tone: "ink" as const };
  if (e.bookingState === "closed") return { label: "Bookings closed", tone: "paper" as const };
  if (e.bookingState === "not_open") return { label: "Opening soon", tone: "sky" as const };
  if (e.remaining <= 10) return { label: `Last ${e.remaining} spots`, tone: "flare" as const };
  if (e.remaining / Math.max(e.capacity, 1) <= 0.3) return { label: "Selling fast", tone: "flare" as const };
  return null;
}

export function EventPoster({ e, className, priority, sizes, portrait, meta }: { e: Pick<EventView, "bannerUrl" | "title" | "accent" | "id">; className?: string; priority?: boolean; sizes?: string; portrait?: boolean; meta?: string }) {
  return (
    <div className={cn("relative overflow-hidden", className)}>
      {e.bannerUrl ? (
        <Image src={e.bannerUrl} alt="" fill sizes={sizes ?? "(max-width: 768px) 100vw, 50vw"} className="object-cover" priority={priority} />
      ) : (
        <EventArt title={e.title} accent={e.accent} seed={e.id} portrait={portrait} meta={meta} />
      )}
    </div>
  );
}

export function EventCard({ e, index = 0 }: { e: EventView; index?: number }) {
  const d = dateParts(e.startsAt);
  const badge = availabilityBadge(e);
  const pct = e.capacity ? Math.round(((e.seatsSold + e.seatsHeld) / e.capacity) * 100) : 0;
  return (
    <article className="group relative">
      <Link
        href={`/events/${e.slug}`}
        className="group/card flex h-full flex-col overflow-hidden rounded-[18px] border border-border/60 bg-card transition duration-300 hover:-translate-y-1 hover:border-volt/70 hover:shadow-[0_24px_50px_-24px_rgba(212,255,58,.35)] dark:border-white/10"
        aria-label={`${e.title}, ${formatEventDate(e.startsAt)}${badge ? `, ${badge.label}` : ""}`}
      >
        <div className="relative aspect-[16/10] overflow-hidden">
          <EventPoster e={e} priority={index < 2} meta={e.categories.map((c) => c.name).join(" · ")} className="h-full transition duration-700 group-hover/card:scale-105" />
          <div className="absolute bottom-3 left-3 flex flex-col items-center rounded-sm bg-paper px-3 py-1.5 text-ink">
            <span className="font-display text-sm leading-none tracking-widest">{d.month}</span>
            <span className="font-display text-4xl leading-none">{d.day}</span>
            <span className="font-display text-xs leading-none tracking-widest">{d.weekday}</span>
          </div>
          {badge && (
            <Sticker tone={badge.tone} className="absolute right-3 top-3 border-transparent">
              {badge.label}
            </Sticker>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-3 p-5">
          <h3 className="text-[2.6rem] leading-[0.9] md:text-5xl">{e.title}</h3>
          {e.tagline && <p className="line-clamp-2 text-muted-foreground">{e.tagline}</p>}
          <ul className="flex flex-col gap-1.5 text-sm font-semibold">
            <li className="flex items-center gap-2"><Clock className="size-4 shrink-0" aria-hidden />{formatEventDate(e.startsAt)} · {formatEventTime(e.startsAt)}</li>
            <li className="flex items-center gap-2"><MapPin className="size-4 shrink-0" aria-hidden /><span className="truncate">{e.venueName}{e.city ? `, ${e.city}` : ""}</span></li>
          </ul>
          <div className="flex flex-wrap gap-2" aria-label="Distances">
            {e.categories.map((c) => (
              <span key={c.id} className={cn("rounded-sm border border-border/60 px-2.5 py-0.5 font-display text-lg tracking-[0.06em] dark:border-white/20", c.remaining === 0 && "line-through opacity-50")}>
                {c.name}
              </span>
            ))}
          </div>
          {e.bookingState === "open" && (
            <div>
              <div className="flex justify-between text-xs font-bold uppercase tracking-wide">
                <span>{e.remaining} spots left</span>
                <span>{pct}% booked</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" role="presentation">
                <div className="h-full rounded-full bg-volt" style={{ width: `${Math.max(pct, 4)}%` }} />
              </div>
            </div>
          )}
          <div className="mt-auto flex items-end justify-between pt-2">
            <p>
              <span className="block text-xs font-bold uppercase tracking-wide text-muted-foreground">From</span>
              <span className="font-display text-4xl leading-none">{e.fromPricePaise !== null ? formatINR(e.fromPricePaise) : "TBA"}</span>
            </p>
            <span className="grid size-12 place-items-center rounded-full bg-volt text-ink transition duration-300 group-hover/card:-rotate-45" aria-hidden>
              <ArrowUpRight className="size-6" />
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}
