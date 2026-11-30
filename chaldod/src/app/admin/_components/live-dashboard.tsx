"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, Clock, IndianRupee, Receipt, Ticket, Users, Wallet } from "lucide-react";
import { formatINR } from "@/lib/money";
import { cn, formatDateTime, formatEventDate } from "@/lib/utils";
import type { DashboardStats } from "../_lib/stats";
import { timeAgo } from "../_lib/time";
import { StatusPill } from "./status";

const POLL_MS = 5000;
const nf = new Intl.NumberFormat("en-IN");

function useLiveStats(initial: DashboardStats) {
  const [stats, setStats] = useState(initial);
  const [updatedAt, setUpdatedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const [state, setState] = useState<"live" | "paused" | "error">("live");
  const inflight = useRef(false);
  const router = useRouter();

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const tick = async () => {
      if (inflight.current || document.visibilityState === "hidden") return;
      inflight.current = true;
      try {
        const res = await fetch("/api/admin/stats", { cache: "no-store" });
        if (res.status === 401 || res.status === 403) {
          router.push("/admin/login?next=/admin");
          return;
        }
        if (!res.ok) throw new Error(String(res.status));
        setStats(await res.json());
        setUpdatedAt(Date.now());
        setState("live");
      } catch {
        setState("error");
      } finally {
        inflight.current = false;
      }
    };
    const start = () => {
      if (timer) return;
      timer = setInterval(tick, POLL_MS);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const onVis = () => {
      if (document.visibilityState === "hidden") {
        stop();
        setState("paused");
      } else {
        setState("live");
        void tick();
        start();
      }
    };
    start();
    document.addEventListener("visibilitychange", onVis);
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      stop();
      clearInterval(clock);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [router]);

  return { stats, updatedAgo: Math.max(0, Math.round((now - updatedAt) / 1000)), state, now };
}

function LivePill({ state, ago }: { state: "live" | "paused" | "error"; ago: number }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-md border border-ink/20 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-ink",
        state === "live" ? "bg-success-bg" : state === "paused" ? "bg-paper" : "bg-danger-bg",
      )}
      aria-live="off"
    >
      <span aria-hidden className={cn("size-2.5 rounded-full bg-ink", state === "live" && "animate-pulse")} />
      {state === "live" ? `Live · updated ${ago}s ago` : state === "paused" ? "Paused while tab is hidden" : `Reconnecting… last update ${ago}s ago`}
    </span>
  );
}

function Tile({ label, value, sub, icon, tone, className }: { label: string; value: string; sub?: string; icon: React.ReactNode; tone?: string; className?: string }) {
  return (
    <div className={cn("brutal flex min-w-0 flex-col justify-between gap-3 p-4", tone ?? "bg-card text-card-foreground", tone && "text-ink", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-widest opacity-80">{label}</span>
        <span aria-hidden className="[&_svg]:size-5">{icon}</span>
      </div>
      <div>
        <div className="font-display text-[clamp(1.9rem,3.2vw,3rem)] leading-none tabular-nums [overflow-wrap:anywhere]">{value}</div>
        {sub && <div className="mt-1 text-sm font-medium opacity-80">{sub}</div>}
      </div>
    </div>
  );
}

function Meter({ sold, held, capacity, label }: { sold: number; held: number; capacity: number; label: string }) {
  const pct = capacity > 0 ? Math.min(100, (sold / capacity) * 100) : 0;
  const heldPct = capacity > 0 ? Math.min(100 - pct, (held / capacity) * 100) : 0;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={capacity}
      aria-valuenow={sold}
      aria-valuetext={`${sold} of ${capacity} sold${held ? `, ${held} on hold` : ""}`}
      className="flex h-3 w-full overflow-hidden rounded-sm bg-muted"
    >
      <div className="h-full bg-volt" style={{ width: `${pct}%` }} />
      {heldPct > 0 && <div className="h-full bg-[repeating-linear-gradient(45deg,var(--warning-bg)_0_4px,transparent_4px_8px)]" style={{ width: `${heldPct}%` }} />}
    </div>
  );
}

export function LiveDashboard({ initial }: { initial: DashboardStats }) {
  const { stats, updatedAgo, state, now } = useLiveStats(initial);
  const t = stats.totals;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LivePill state={state} ago={updatedAgo} />
        <p className="text-sm text-muted-foreground">Totals count confirmed bookings only.</p>
      </div>

      {/* Bento tiles */}
      <section aria-label="Key numbers" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-6">
        <Tile className="col-span-2 lg:col-span-2 lg:row-span-2 [&_.font-display]:sm:text-7xl" tone="bg-volt" label="Gross collected" value={formatINR(t.grossPaise)} sub={`${nf.format(t.bookings)} bookings`} icon={<IndianRupee />} />
        <Tile className="lg:col-span-2" label="Registrations" value={nf.format(t.bookings)} sub="Confirmed bookings" icon={<Receipt />} />
        <Tile className="lg:col-span-2" label="Attendees" value={nf.format(t.attendees)} sub={`${nf.format(t.checkedIn)} checked in`} icon={<Users />} />
        <Tile className="lg:col-span-2" label="Est. Razorpay fees" value={formatINR(t.feesPaise)} sub="incl. GST on fee" icon={<Wallet />} />
        <Tile className="lg:col-span-1" label="Net" value={formatINR(t.netPaise)} sub="Gross − fees" icon={<Ticket />} />
        <Tile className="lg:col-span-1" tone={stats.holds.bookings ? "bg-warning-bg" : undefined} label="On hold" value={nf.format(stats.holds.bookings)} sub={`${nf.format(stats.holds.seats)} seats in checkout`} icon={<Clock />} />
      </section>

      {stats.review.length > 0 && (
        <section aria-labelledby="review-h" className="brutal bg-danger-bg p-4 text-ink">
          <h2 id="review-h" className="mb-3 flex items-center gap-2 text-3xl">
            <AlertTriangle aria-hidden className="size-6" /> Needs review ({stats.review.length})
          </h2>
          <ul className="flex flex-col gap-2">
            {stats.review.map((r) => (
              <li key={r.code}>
                <Link href={`/admin/bookings/${r.code}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border-2 border-ink bg-paper px-3 py-2 text-sm hover:-translate-y-px">
                  <span className="font-mono font-bold">{r.code}</span>
                  <span className="font-semibold">{r.lead}</span>
                  <span className="text-ink/70">{r.event}</span>
                  <span className="min-w-0 flex-1 truncate font-mono text-xs">{r.reason}</span>
                  <ArrowRight aria-hidden className="size-4" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.15fr_1fr]">
        <section aria-labelledby="events-h">
          <h2 id="events-h" className="mb-3 text-4xl">By event</h2>
          {stats.events.length === 0 ? (
            <p className="brutal bg-card p-4 text-muted-foreground">No events yet. <Link className="font-semibold underline" href="/admin/events/new">Create one</Link>.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {stats.events.map((e) => (
                <li key={e.id} className="brutal-sm bg-card p-4">
                  <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/admin/events/${e.id}`} className="font-display text-2xl leading-none hover:underline">{e.title}</Link>
                      <div className="mt-1 text-sm text-muted-foreground">{formatEventDate(e.startsAt, { year: "numeric" })}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusPill kind="event" status={e.status} />
                    </div>
                  </div>
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                    <span><strong className="tabular-nums">{nf.format(e.sold)}</strong> / {nf.format(e.capacity)} sold{e.held ? ` · ${e.held} on hold` : ""}</span>
                    <span className="font-bold tabular-nums">{formatINR(e.grossPaise)}</span>
                  </div>
                  <Meter sold={e.sold} held={e.held} capacity={e.capacity} label={`${e.title} seats`} />
                  {e.categories.length > 0 && (
                    <table className="mt-3 w-full text-sm">
                      <caption className="sr-only">{e.title} by run category</caption>
                      <thead className="text-left text-xs uppercase tracking-wider text-muted-foreground">
                        <tr>
                          <th scope="col" className="py-1 font-bold">Category</th>
                          <th scope="col" className="w-2/5 py-1 font-bold">Sold</th>
                          <th scope="col" className="py-1 text-right font-bold">Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {e.categories.map((c) => (
                          <tr key={c.id} className={cn("border-t border-border/20", !c.active && "opacity-60")}>
                            <th scope="row" className="py-1.5 pr-2 text-left font-semibold">{c.name}{!c.active && " (inactive)"}</th>
                            <td className="py-1.5 pr-3">
                              <div className="flex items-center gap-2">
                                <span className="w-14 shrink-0 tabular-nums">{c.sold}/{c.capacity}</span>
                                <Meter sold={c.sold} held={c.held} capacity={c.capacity} label={`${c.name} seats`} />
                              </div>
                            </td>
                            <td className="py-1.5 text-right tabular-nums">{formatINR(c.revenuePaise)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="recent-h">
          <div className="mb-3 flex items-end justify-between gap-2">
            <h2 id="recent-h" className="text-4xl">Recent bookings</h2>
            <Link href="/admin/attendees?status=all" className="text-sm font-semibold underline underline-offset-4">All attendees</Link>
          </div>
          {stats.recent.length === 0 ? (
            <p className="brutal bg-card p-4 text-muted-foreground">No bookings yet. They show up here within 5 seconds.</p>
          ) : (
            <ol className="brutal divide-y-2 divide-border/15 overflow-hidden bg-card">
              {stats.recent.map((r) => (
                <li key={r.code}>
                  <Link href={`/admin/bookings/${r.code}`} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 px-4 py-2.5 hover:bg-muted">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="font-mono text-sm font-bold">{r.code}</span>
                      <span className="truncate font-semibold">{r.lead}</span>
                      {r.review && <AlertTriangle aria-label="Needs review" className="size-4 shrink-0 text-danger" />}
                    </span>
                    <span className="text-right font-bold tabular-nums">{formatINR(r.totalPaise)}</span>
                    <span className="truncate text-sm text-muted-foreground">
                      {r.event} · {r.quantity} {r.quantity === 1 ? "runner" : "runners"} · <time dateTime={r.createdAt} title={formatDateTime(r.createdAt)}>{timeAgo(r.createdAt, now)}</time>
                    </span>
                    <span className="text-right"><StatusPill status={r.status} /></span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
