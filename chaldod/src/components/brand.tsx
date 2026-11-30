import { existsSync } from "node:fs";
import path from "node:path";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

const LOGO = "/brand/logo.png";
const hasLogo = existsSync(path.join(process.cwd(), "public", LOGO));

/** Uses /public/brand/logo.png when present, otherwise a typographic mark. Wordmark: CHAL દોડ. */
export function Logo({ className, size = 40 }: { className?: string; size?: number }) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-2.5", className)} aria-label="Chal Dod home">
      {hasLogo ? (
        <Image src={LOGO} alt="" width={size} height={size} className="rounded-full bg-white ring-1 ring-black/10 transition group-hover:scale-105" priority />
      ) : (
        <span aria-hidden className="grid place-items-center rounded-full bg-paper font-display text-ink" style={{ width: size, height: size, fontSize: size * 0.45 }}>
          CD
        </span>
      )}
      <span className="flex items-baseline gap-1.5 leading-none">
        <span className="font-display text-[1.7rem] tracking-[0.04em]">CHAL</span>
        <span className="font-guj text-[1.45rem] font-extrabold [font-stretch:75%]">દોડ</span>
      </span>
    </Link>
  );
}

/** Infinite ticker band. Duplicated content for a seamless loop; paused under reduced motion. */
export function Marquee({ items, tone = "ink", reverse, className }: { items: string[]; tone?: "volt" | "flare" | "bubble" | "sky" | "ink" | "paper"; reverse?: boolean; className?: string }) {
  const bg = { volt: "bg-volt text-ink", flare: "bg-flare text-ink", bubble: "bg-bubble text-ink", sky: "bg-sky text-ink", ink: "bg-ink text-paper", paper: "bg-paper text-ink" }[tone];
  const row = (
    <div className="flex shrink-0 items-center gap-8 pr-8">
      {items.map((t, i) => (
        <span key={i} className="flex items-center gap-8 font-display text-[2.1rem] leading-none tracking-[0.04em] md:text-5xl">
          <span className={i % 2 ? "text-outline" : undefined}>{t}</span>
          <span aria-hidden className="inline-block size-2.5 rotate-45 bg-current" />
        </span>
      ))}
    </div>
  );
  return (
    <div className={cn("relative flex overflow-hidden border-y border-white/10 py-4", bg, className)} aria-hidden>
      <div className={cn("flex w-max will-change-transform", reverse ? "animate-marquee-reverse" : "animate-marquee")}>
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
      <circle cx="12" cy="96" r="7" fill="var(--volt)" />
      <path d="M300 10v34" stroke="currentColor" strokeWidth="2.5" />
      <path d="M300 10h18l-5 7 5 7h-18" fill="var(--volt)" />
    </svg>
  );
}

const ART: Record<string, { accent: string; bg1: string; bg2: string }> = {
  volt: { accent: "#D4FF3A", bg1: "#0A0A0A", bg2: "#1A1D12" },
  flare: { accent: "#FF4A1C", bg1: "#0A0A0A", bg2: "#2A0E07" },
  bubble: { accent: "#E6E0D3", bg1: "#0A0A0A", bg2: "#24221E" },
  sky: { accent: "#9FC2FF", bg1: "#0A0A0A", bg2: "#141A24" },
};

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Generated editorial poster for events without a photo: dark, grainy, motion-blur
 * speed streaks, huge condensed title. Deterministic per event, zero network.
 */
export function EventArt({ title, accent, seed, className, portrait, meta, date }: { title: string; accent?: string | null; seed: string; className?: string; big?: boolean; portrait?: boolean; meta?: string; date?: { day: string; month: string; weekday: string } }) {
  const c = ART[accent ?? "volt"] ?? ART.volt;
  const h = hash(seed);
  const r = (n: number, i: number) => (h >>> (i * 3)) % n;
  const W = 400;
  const H = portrait ? 500 : 260;
  const uid = `ea${h.toString(36)}`;
  // Fit any title length: greedy-wrap into ≤3 lines, then size by BOTH width and height
  // so long names never overflow the frame (Bebas glyph ≈ 0.43em wide).
  const maxW = 352;
  const topSafe = date ? 96 : meta ? 84 : 66;
  const avail = H - topSafe - 22;
  const fit = (lines: string[]) => Math.min(portrait ? 120 : 92, Math.floor(maxW / (Math.max(...lines.map((l) => l.length), 3) * 0.43)), Math.floor(avail / (lines.length * 0.9)));
  const wrap = (n: number) => {
    const ws = title.toUpperCase().split(/\s+/).filter(Boolean);
    const target = Math.ceil(ws.join(" ").length / n);
    const out: string[] = [];
    for (const w of ws) {
      const last = out[out.length - 1];
      if (last && (last + " " + w).length <= target && out.length >= 1) out[out.length - 1] = last + " " + w;
      else out.push(w);
    }
    while (out.length > 3) out.splice(1, 2, out[1] + " " + out[2]);
    return out;
  };
  // Prefer a stacked poster (more lines) unless it costs >20% font size.
  const cands = [1, 2, 3].map((n) => { const w = wrap(n); return { w, f: fit(w) }; });
  const best = Math.max(...cands.map((c) => c.f));
  const pick = [...cands].reverse().find((c) => c.w.length > 1 && c.f >= best * 0.93) ?? cands.find((c) => c.f === best)!;
  const words = pick.w;
  const fs = pick.f;
  const lh = fs * 0.9;
  const baseY = H - 24 - (words.length - 1) * lh;
  const streaks = Array.from({ length: 7 }, (_, i) => ({ y: 18 + ((r(97, i) + i * 53) % (H - 60)), w: 120 + r(220, i + 2), x: r(200, i + 4) - 40, o: 0.12 + (r(5, i) / 20) }));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className={cn("block h-full w-full", className)} role="img" aria-label={`${title} poster`}>
      <defs>
        <linearGradient id={`${uid}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c.bg1} />
          <stop offset="1" stopColor={c.bg2} />
        </linearGradient>
        <linearGradient id={`${uid}s`} x1="0" x2="1">
          <stop offset="0" stopColor={c.accent} stopOpacity="0" />
          <stop offset=".6" stopColor={c.accent} stopOpacity=".9" />
          <stop offset="1" stopColor="#fff" stopOpacity="1" />
        </linearGradient>
        <filter id={`${uid}n`}>
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .5 0" />
        </filter>
      </defs>
      <rect width={W} height={H} fill={`url(#${uid}g)`} />
      {streaks.map((s, i) => (
        <rect key={i} x={s.x} y={s.y} width={s.w} height={i % 3 === 0 ? 5 : 2} rx="2" fill={`url(#${uid}s)`} opacity={s.o} />
      ))}
      <rect x="20" y="20" width={W - 40} height={H - 40} fill="none" stroke="#F4F1EA" strokeOpacity=".22" strokeWidth="1.5" />
      <text x="34" y="48" fontFamily="Bebas Neue, Impact, sans-serif" fontSize="17" letterSpacing="3" fill="#F4F1EA" opacity=".8">
        CHAL DOD · VADODARA
      </text>
      {date ? (
        <g fontFamily="Bebas Neue, Impact, sans-serif" textAnchor="end">
          <text x={W - 32} y="74" fontSize="40" fill="#F4F1EA" letterSpacing="0.5">{date.day}</text>
          <text x={W - 32} y="90" fontSize="13" fill={c.accent} letterSpacing="2">{`${date.month} · ${date.weekday}`}</text>
        </g>
      ) : (
        <circle cx={W - 40} cy="42" r="5" fill={c.accent} />
      )}
      {meta && (
        <text x="34" y="70" fontFamily="Bebas Neue, Impact, sans-serif" fontSize="15" letterSpacing="2.5" fill={c.accent}>
          {meta}
        </text>
      )}
      {words.map((w, i) => (
        <text key={i} x="30" y={baseY + i * lh} fontFamily="Bebas Neue, Impact, sans-serif" fontSize={fs} fill={i === words.length - 1 ? c.accent : "#F4F1EA"} letterSpacing="0.5">
          {w}
        </text>
      ))}
      <rect width={W} height={H} filter={`url(#${uid}n)`} opacity=".14" />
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
