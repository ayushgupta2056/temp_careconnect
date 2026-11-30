"use client";

import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

/** CSS-only entrance (runs without JS, so the hero/LCP is never blocked on hydration). */
export function HeroReveal({ children }: { children: React.ReactNode }) {
  return <div className="motion-safe:animate-[reveal-up_.7s_cubic-bezier(.16,1,.3,1)_both]">{children}</div>;
}

/** Scroll reveal (pure CSS, see .reveal in globals.css). Never hides content without support. */
export function Reveal({ children, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  return <div className={className ? `reveal ${className}` : "reveal"}>{children}</div>;
}

/** Count-up number that starts when visible. */
export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduce = useReducedMotion();
  const [n, setN] = useState(reduce ? value : 0);
  useEffect(() => {
    if (!inView || reduce) return;
    const c = animate(0, value, { duration: 1.4, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => setN(Math.round(v)) });
    return () => c.stop();
  }, [inView, value, reduce]);
  return (
    <span ref={ref} aria-label={`${value.toLocaleString("en-IN")}${suffix}`}>
      <span aria-hidden>
        {n.toLocaleString("en-IN")}
        {suffix}
      </span>
    </span>
  );
}
