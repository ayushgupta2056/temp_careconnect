import { existsSync } from "node:fs";
import path from "node:path";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

const LOGO = "/brand/logo.png";
const hasLogo = existsSync(path.join(process.cwd(), "public", LOGO));

/** Uses /public/brand/logo.png when present, otherwise a typographic wordmark. */
export function Logo({ className, size = 40 }: { className?: string; size?: number }) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-2", className)} aria-label="Chal Dod home">
      {hasLogo ? (
        <Image src={LOGO} alt="" width={size} height={size} className="rounded-full border-2 border-ink" priority />
      ) : (
        <span aria-hidden className="grid place-items-center rounded-full border-[3px] border-ink bg-volt font-display text-ink transition group-hover:rotate-[-8deg]" style={{ width: size, height: size, fontSize: size * 0.5 }}>
          CD
        </span>
      )}
      <span className="font-display text-3xl leading-none tracking-wide">CHAL DOD</span>
    </Link>
  );
}

/** Infinite ticker band. Duplicated content for a seamless loop; paused under reduced motion. */
export function Marquee({ items, tone = "volt", reverse, className }: { items: string[]; tone?: "volt" | "flare" | "bubble" | "sky" | "ink"; reverse?: boolean; className?: string }) {
  const bg = { volt: "bg-volt text-ink", flare: "bg-flare text-ink", bubble: "bg-bubble text-ink", sky: "bg-sky text-ink", ink: "bg-ink text-paper" }[tone];
  const row = (
    <div className="flex shrink-0 items-center gap-6 pr-6">
      {items.map((t, i) => (
        <span key={i} className="flex items-center gap-6 font-display text-3xl tracking-wide md:text-4xl">
          {t}
          <Star className="size-6" />
        </span>
      ))}
    </div>
  );
  return (
    <div className={cn("relative flex overflow-hidden border-y-[3px] border-ink py-3", bg, className)} aria-hidden>
      <div className={cn("flex w-max", reverse ? "animate-marquee-reverse" : "animate-marquee")}>
        {row}
        {row}
        {row}
        {row}
      </div>
    </div>
  );
}

export function Star({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <path d="M12 0l2.6 8.2L23 9.4l-6.6 5.2L18.5 23 12 18.2 5.5 23l2.1-8.4L1 9.4l8.4-1.2z" />
    </svg>
  );
}

/** Hand-drawn style running route squiggle with start/finish pins. */
export function RouteDoodle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 120" className={className} aria-hidden fill="none">
      <path d="M12 96c30-60 64 8 96-26s40-58 78-36 34 58 70 42 34-44 52-50" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeDasharray="2 12" />
      <circle cx="12" cy="96" r="9" fill="var(--volt)" stroke="var(--ink)" strokeWidth="3" />
      <path d="M300 10v34" stroke="var(--ink)" strokeWidth="3" />
      <path d="M300 10h18l-5 7 5 7h-18" fill="var(--flare)" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

const ART: Record<string, { bg: string; fg: string; dot: string }> = {
  volt: { bg: "#D4FF3A", fg: "#0B0B0F", dot: "#FF5A1F" },
  flare: { bg: "#FF5A1F", fg: "#0B0B0F", dot: "#D4FF3A" },
  bubble: { bg: "#FF8AD8", fg: "#0B0B0F", dot: "#7CC4FF" },
  sky: { bg: "#7CC4FF", fg: "#0B0B0F", dot: "#FF8AD8" },
};

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Generated poster art for events without a banner photo: bold type + route lines.
 * Deterministic per event, zero network, never stock imagery.
 */
export function EventArt({ title, accent, seed, className, big }: { title: string; accent?: string | null; seed: string; className?: string; big?: boolean }) {
  const c = ART[accent ?? "volt"] ?? ART.volt;
  const h = hash(seed);
  const r = (n: number, i: number) => ((h >>> (i * 3)) % n);
  const word = title.split(" ")[0]?.toUpperCase() ?? "RUN";
  const paths = [0, 1, 2].map((i) => {
    const y = 40 + i * 70 + r(30, i);
    return `M-20 ${y} C 120 ${y - 60 + r(50, i + 1)}, 220 ${y + 70 - r(40, i + 2)}, 420 ${y - 20 + r(30, i + 3)}`;
  });
  return (
    <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" className={cn("block h-full w-full", className)} role="img" aria-label={`${title} poster`}>
      <rect width="400" height="260" fill={c.bg} />
      <g opacity=".18" fill={c.fg}>
        {Array.from({ length: 13 }).map((_, x) =>
          Array.from({ length: 9 }).map((__, y) => <circle key={`${x}-${y}`} cx={x * 32 + 8} cy={y * 32 + 8} r="2" />),
        )}
      </g>
      {paths.map((d, i) => (
        <path key={i} d={d} stroke={c.fg} strokeWidth={i === 1 ? 7 : 3} strokeDasharray={i === 1 ? undefined : "3 12"} strokeLinecap="round" fill="none" />
      ))}
      <circle cx={60 + r(260, 4)} cy={60 + r(140, 5)} r={big ? 26 : 22} fill={c.dot} stroke={c.fg} strokeWidth="4" />
      <text x="20" y="242" fontFamily="Bebas Neue, Impact, sans-serif" fontSize={word.length > 7 ? 74 : 96} fill={c.fg} letterSpacing="1">
        {word}
      </text>
    </svg>
  );
}

export function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="2.2">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}
