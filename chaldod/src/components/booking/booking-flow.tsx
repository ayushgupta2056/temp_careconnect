"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Copy, Lock, Minus, Plus, Timer, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, fieldAria, Input, Select, Textarea } from "@/components/ui/field";
import { Sticker } from "@/components/ui/misc";
import { attendeeValidator, contactValidator, optionsFor, type FormField } from "@/lib/form-schema";
import { formatINR } from "@/lib/money";
import type { PriceBreakdown } from "@/lib/pricing";
import { cn, formatEventDate, formatEventTime } from "@/lib/utils";
import { openCheckout, type CheckoutParams } from "./checkout";

type Cat = { id: string; name: string; pricePaise: number; remaining: number; description: string };
type EventInfo = { id: string; slug: string; title: string; startsAt: string; venueName: string; maxPerBooking: number; remaining: number; categories: Cat[] };
type Answers = Record<string, string | boolean>;
export type RetryBooking = {
  bookingId: string;
  code: string;
  status: string;
  canRetry: boolean;
  holdExpiresAt: string;
  pricing: PriceBreakdown;
  leadName: string;
  reason: "failed" | "cancelled" | null;
};

const STEPS = ["Runners", "Details", "Review & pay", "Done"];

function newKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

/* ───────────────────────── shared bits ───────────────────────── */

function Progress({ step }: { step: number }) {
  return (
    <nav aria-label="Booking progress" className="mb-8">
      <ol className="flex items-center gap-2">
        {STEPS.map((label, i) => {
          const done = i < step;
          const current = i === step;
          return (
            <li key={label} className="flex flex-1 items-center gap-2" aria-current={current ? "step" : undefined}>
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-full border-2 border-foreground/20 font-display text-lg transition",
                  done && "border-volt bg-volt text-ink",
                  current && "border-volt bg-transparent text-volt [:root:not([data-theme=dark])_&]:bg-volt [:root:not([data-theme=dark])_&]:text-ink",
                  !done && !current && "bg-card text-muted-foreground",
                )}
              >
                {done ? <Check className="size-4" aria-hidden /> : i + 1}
              </span>
              <span className={cn("hidden text-sm font-bold uppercase tracking-wide sm:block", !current && "text-muted-foreground")}>{label}</span>
              <span className="sr-only">{done ? "(completed)" : current ? "(current step)" : ""}</span>
              {i < STEPS.length - 1 && <span aria-hidden className={cn("h-0.5 flex-1 rounded-full", done ? "bg-volt" : "bg-foreground/15")} />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function HoldTimer({ until, onExpire }: { until: string; onExpire: () => void }) {
  const end = useMemo(() => new Date(until).getTime(), [until]);
  const [left, setLeft] = useState(() => Math.max(0, end - Date.now()));
  const fired = useRef(false);
  useEffect(() => {
    const t = setInterval(() => {
      const l = Math.max(0, end - Date.now());
      setLeft(l);
      if (l === 0 && !fired.current) {
        fired.current = true;
        onExpire();
      }
    }, 1000);
    return () => clearInterval(t);
  }, [end, onExpire]);
  const m = Math.floor(left / 60000);
  const s = Math.floor((left % 60000) / 1000);
  const low = left < 3 * 60_000;
  return (
    <div className={cn("flex items-center gap-2 rounded-full px-4 py-2 font-bold text-ink", low ? "bg-flare" : "bg-volt")} role="timer" aria-live="off">
      <Timer className="size-5 shrink-0" aria-hidden />
      <span>Spots held for</span>
      <span className="font-display text-2xl tabular-nums leading-none">{m}:{String(s).padStart(2, "0")}</span>
    </div>
  );
}

function PriceSummary({ pricing }: { pricing: PriceBreakdown }) {
  return (
    <dl className="flex flex-col gap-2 text-base">
      {pricing.lines.map((l) => (
        <div key={l.categoryId} className="flex justify-between gap-3">
          <dt>{l.name} <span className="text-muted-foreground">× {l.quantity} @ {formatINR(l.unitPricePaise)}</span></dt>
          <dd className="font-semibold tabular-nums">{formatINR(l.lineTotalPaise)}</dd>
        </div>
      ))}
      {pricing.convenienceFeePaise > 0 && (
        <div className="flex justify-between gap-3"><dt>Convenience fee</dt><dd className="font-semibold tabular-nums">{formatINR(pricing.convenienceFeePaise)}</dd></div>
      )}
      {pricing.gstPaise > 0 && (
        <div className="flex justify-between gap-3"><dt>GST</dt><dd className="font-semibold tabular-nums">{formatINR(pricing.gstPaise)}</dd></div>
      )}
      {pricing.gatewayFeePaise > 0 && (
        <div className="flex justify-between gap-3"><dt>Payment gateway fee</dt><dd className="font-semibold tabular-nums">{formatINR(pricing.gatewayFeePaise)}</dd></div>
      )}
      <div className="mt-2 flex items-end justify-between gap-3 border-t border-dashed border-foreground/25 pt-3">
        <dt className="font-display text-3xl">Total</dt>
        <dd className="font-display text-5xl leading-none tabular-nums" data-testid="total">{formatINR(pricing.totalPaise)}</dd>
      </div>
    </dl>
  );
}

/* ───────────────────────── field renderer ───────────────────────── */

function AttendeeField({
  f,
  idx,
  value,
  onChange,
  error,
  cats,
  catAvailable,
  showSpots,
}: {
  f: FormField;
  idx: number;
  value: string | boolean | undefined;
  onChange: (v: string | boolean) => void;
  error?: string;
  cats: Cat[];
  catAvailable: (catId: string) => boolean;
  showSpots?: boolean;
}) {
  const id = `a${idx}-${f.key}`;
  const aria = fieldAria(id, error, f.help);
  if (f.key === "run_category") {
    return (
      <fieldset className="sm:col-span-2" aria-describedby={error ? `${id}-error` : undefined}>
        <legend className="mb-1.5 text-sm font-bold uppercase tracking-wide">
          {f.label} <span className="text-danger" aria-hidden>*</span>
        </legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" role="radiogroup" aria-label={f.label}>
          {cats.map((c) => {
            const checked = value === c.id;
            const disabled = !checked && !catAvailable(c.id);
            return (
              <label
                key={c.id}
                className={cn(
                  "relative flex cursor-pointer flex-col items-start gap-0.5 rounded-[14px] border border-foreground/15 bg-card px-3 py-2.5 transition active:scale-[.97] has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-ring",
                  checked && "border-volt bg-volt text-ink",
                  disabled && "cursor-not-allowed opacity-45 hover:translate-0",
                )}
              >
                <input type="radio" name={id} value={c.id} checked={checked} disabled={disabled} onChange={() => onChange(c.id)} className="sr-only" />
                <span className="font-display text-3xl leading-none">{c.name}</span>
                <span className="text-sm font-semibold">{formatINR(c.pricePaise)}</span>
                <span className={cn("text-xs font-bold uppercase", checked ? "text-ink/80" : "text-muted-foreground")}>{c.remaining === 0 ? "Sold out" : disabled ? "No spots left" : showSpots ? `${c.remaining} left` : "Available"}</span>
                {checked && <Check className="absolute right-2 top-2 size-5" aria-hidden />}
              </label>
            );
          })}
        </div>
        {error && <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm font-semibold text-danger">{error}</p>}
      </fieldset>
    );
  }
  const common = { ...aria, required: f.required, placeholder: f.placeholder };
  const str = typeof value === "string" ? value : "";
  let control: React.ReactNode;
  switch (f.type) {
    case "long_text":
      control = <Textarea {...common} value={str} onChange={(e) => onChange(e.target.value)} maxLength={f.max ?? 1000} />;
      break;
    case "number":
      control = <Input {...common} type="number" inputMode="numeric" min={f.min} max={f.max} value={str} onChange={(e) => onChange(e.target.value)} />;
      break;
    case "email":
      control = <Input {...common} type="email" inputMode="email" autoComplete="email" value={str} onChange={(e) => onChange(e.target.value)} />;
      break;
    case "phone":
      control = <Input {...common} type="tel" inputMode="tel" autoComplete="tel" value={str} onChange={(e) => onChange(e.target.value)} />;
      break;
    case "date":
      control = <Input {...common} type="date" value={str} onChange={(e) => onChange(e.target.value)} />;
      break;
    case "dropdown":
    case "tshirt":
      control = (
        <Select {...common} value={str} onChange={(e) => onChange(e.target.value)}>
          <option value="">Select…</option>
          {optionsFor(f).map((o) => <option key={o} value={o}>{o}</option>)}
        </Select>
      );
      break;
    case "radio":
      return (
        <fieldset className="sm:col-span-2">
          <legend className="mb-1.5 text-sm font-bold uppercase tracking-wide">{f.label}{f.required && <span className="text-danger" aria-hidden> *</span>}</legend>
          <div className="flex flex-wrap gap-2">
            {optionsFor(f).map((o) => (
              <label key={o} className={cn("cursor-pointer rounded-full border border-foreground/15 bg-card px-4 py-2 font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-ring", str === o && "border-volt bg-volt text-ink")}>
                <input type="radio" name={id} value={o} checked={str === o} onChange={() => onChange(o)} className="sr-only" />
                {o}
              </label>
            ))}
          </div>
          {error && <p role="alert" className="mt-1.5 text-sm font-semibold text-danger">{error}</p>}
        </fieldset>
      );
    case "checkbox":
      return (
        <div className="sm:col-span-2">
          <label className="flex cursor-pointer items-start gap-3 font-semibold">
            <input type="checkbox" {...aria} checked={value === true} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-6 shrink-0 accent-[var(--volt)]" />
            <span>{f.label}{f.required && <span className="text-danger" aria-hidden> *</span>}</span>
          </label>
          {error && <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm font-semibold text-danger">{error}</p>}
        </div>
      );
    default:
      control = (
        <div className={cn(f.key === "instagram" && "relative")}>
          {f.key === "instagram" && <span aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-bold text-muted-foreground">@</span>}
          <Input
            {...common}
            type="text"
            autoComplete={f.key === "full_name" ? "name" : f.key === "instagram" ? "off" : undefined}
            autoCapitalize={f.key === "instagram" ? "none" : undefined}
            spellCheck={f.key === "instagram" ? false : undefined}
            className={cn(f.key === "instagram" && "pl-9")}
            value={str}
            onChange={(e) => onChange(f.key === "instagram" ? e.target.value.replace(/^@+/, "") : e.target.value)}
            maxLength={f.max ?? 120}
          />
        </div>
      );
  }
  return (
    <Field id={id} label={f.label} required={f.required} help={f.help} error={error} className={cn(f.type === "long_text" && "sm:col-span-2")}>
      {control}
    </Field>
  );
}

/* ───────────────────────── main flow ───────────────────────── */

export function BookingFlow({ event, fields, retry, showSpots = false }: { event: EventInfo; fields: FormField[]; retry: RetryBooking | null; showSpots?: boolean }) {
  const storageKey = `cd-book-${event.id}`;
  const visible = useMemo(() => fields.filter((f) => !f.hidden), [fields]);
  const maxQty = Math.max(0, Math.min(event.maxPerBooking, event.remaining));
  const defaultCat = event.categories.filter((c) => c.remaining > 0).length === 1 ? event.categories.find((c) => c.remaining > 0)!.id : "";

  const [step, setStep] = useState(0);
  const [qty, setQty] = useState(1);
  const [attendees, setAttendees] = useState<Answers[]>([{ run_category: defaultCat }]);
  const [contact, setContact] = useState({ email: "", phone: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pricing, setPricing] = useState<PriceBreakdown | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState<null | "quote" | "pay" | "verifying">(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [booking, setBooking] = useState<{ bookingId: string; code: string; holdExpiresAt: string } | null>(null);
  const [expired, setExpired] = useState(false);
  const idemKey = useRef<string>("");
  const topRef = useRef<HTMLDivElement>(null);

  // Restore an in-progress form (back button / refresh) from sessionStorage.
  useEffect(() => {
    if (retry) return;
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (!raw) return;
      const saved = JSON.parse(raw) as { qty: number; attendees: Answers[]; contact: { email: string; phone: string } };
      if (saved.qty >= 1 && saved.qty <= maxQty) {
        setQty(saved.qty);
        setAttendees(saved.attendees.slice(0, saved.qty));
        setContact(saved.contact);
      }
    } catch {}
  }, [storageKey, maxQty, retry]);
  useEffect(() => {
    if (retry) return;
    try { sessionStorage.setItem(storageKey, JSON.stringify({ qty, attendees, contact })); } catch {}
  }, [storageKey, qty, attendees, contact, retry]);

  const goto = (s: number) => {
    setStep(s);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const setQuantity = (n: number) => {
    const q = Math.max(1, Math.min(maxQty, n));
    setQty(q);
    setAttendees((a) => {
      const next = a.slice(0, q);
      while (next.length < q) next.push({ run_category: defaultCat });
      return next;
    });
  };

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const a of attendees) if (a.run_category) m[String(a.run_category)] = (m[String(a.run_category)] ?? 0) + 1;
    return m;
  }, [attendees]);

  const update = (i: number, key: string, v: string | boolean) => {
    setAttendees((a) => a.map((x, j) => (j === i ? { ...x, [key]: v } : x)));
    setErrors((e) => {
      const { [`attendees.${i}.${key}`]: _, ...rest } = e;
      return rest;
    });
    // Details changed → any created booking no longer matches; a new one will be created.
    if (booking) resetBooking();
  };

  const copyFromFirst = (i: number) => {
    const skip = new Set(["full_name", "age", "instagram"]);
    setAttendees((a) => a.map((x, j) => (j === i ? { ...x, ...Object.fromEntries(Object.entries(a[0]).filter(([k]) => !skip.has(k))) } : x)));
    toast.success(`Copied run type & extras from runner 1`);
  };

  const resetBooking = useCallback(() => {
    setBooking(null);
    idemKey.current = "";
    setExpired(false);
  }, []);

  const validateDetails = (): boolean => {
    const v = attendeeValidator(visible, event.categories.map((c) => c.id));
    const errs: Record<string, string> = {};
    attendees.forEach((a, i) => {
      const r = v.safeParse(a);
      if (!r.success) for (const issue of r.error.issues) errs[`attendees.${i}.${issue.path.join(".")}`] ??= issue.message;
    });
    const c = contactValidator.safeParse(contact);
    if (!c.success) for (const issue of c.error.issues) errs[`contact.${issue.path.join(".")}`] ??= issue.message;
    for (const cat of event.categories) {
      if ((counts[cat.id] ?? 0) > cat.remaining) errs[`cat.${cat.id}`] = cat.remaining === 0 ? `${cat.name} is sold out.` : (showSpots ? `Only ${cat.remaining} spots left in ${cat.name}.` : `Not enough spots left in ${cat.name}.`);
    }
    setErrors(errs);
    if (Object.keys(errs).length) {
      const first = Object.keys(errs)[0];
      const m = first.match(/^attendees\.(\d+)\.(.+)$/);
      const id = m ? `a${m[1]}-${m[2]}` : first === "contact.email" ? "lead-email" : first === "contact.phone" ? "lead-phone" : null;
      requestAnimationFrame(() => (id ? (document.getElementById(id) as HTMLElement | null) : null)?.focus());
      toast.error("A few details need fixing.");
      return false;
    }
    return true;
  };

  const toReview = async () => {
    if (!validateDetails()) return;
    setBusy("quote");
    setQuoteError(null);
    try {
      const res = await fetch("/api/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventId: event.id, counts }) });
      const data = await res.json();
      if (!res.ok) {
        setQuoteError(data.error ?? "Couldn't price your booking.");
      } else {
        setPricing(data.pricing);
        goto(2);
      }
    } catch {
      setQuoteError("You seem to be offline. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  };

  const launch = async (checkout: CheckoutParams) => {
    await openCheckout(checkout, {
      onDismiss: () => {
        setBusy(null);
        toast("Payment window closed. Your spots are still held: tap Pay to try again.");
      },
      onFailed: (msg) => {
        setBusy(null);
        setPayError(msg);
      },
      onVerifying: () => setBusy("verifying"),
    });
  };

  const pay = async () => {
    if (!agree) {
      setPayError("Please accept the terms & refund policy to continue.");
      document.getElementById("agree")?.focus();
      return;
    }
    setPayError(null);
    setBusy("pay");
    try {
      let res: Response;
      if (booking) {
        res = await fetch(`/api/bookings/${booking.bookingId}/pay`, { method: "POST" });
      } else {
        if (!idemKey.current) idemKey.current = newKey();
        const prepared = attendees.map((a) => Object.fromEntries(visible.map((f) => [f.key, a[f.key] ?? (f.type === "checkbox" ? false : "")])));
        res = await fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventId: event.id, idempotencyKey: idemKey.current, attendees: prepared, contact }),
        });
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBusy(null);
        if (res.status === 410) {
          resetBooking();
          setPayError(data.error);
          return;
        }
        if (data.fieldErrors && Object.keys(data.fieldErrors).length) {
          setErrors(data.fieldErrors);
          idemKey.current = "";
          goto(1);
          toast.error(data.error ?? "Please fix the highlighted fields.");
          return;
        }
        if (res.status === 409) idemKey.current = "";
        setPayError(data.error ?? "Something went wrong. Please try again.");
        return;
      }
      const checkout: CheckoutParams = data.checkout;
      if (!booking) setBooking({ bookingId: checkout.bookingId, code: checkout.bookingCode, holdExpiresAt: checkout.holdExpiresAt });
      try { sessionStorage.removeItem(storageKey); } catch {}
      await launch(checkout);
    } catch (e) {
      setBusy(null);
      setPayError(e instanceof Error && e.message ? e.message : "Network hiccup. Your spots are safe; tap Pay again.");
    }
  };

  /* ───────── retry view (from ?retry=) ───────── */
  if (retry) {
    return (
      <div ref={topRef}>
        <Progress step={2} />
        <div className="brutal bg-card p-6 md:p-8">
          <Header event={event} />
          {retry.reason === "failed" && (
            <p role="alert" className="mt-5 flex items-start gap-2 rounded-[14px] bg-danger-bg p-4 font-semibold text-ink">
              <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden /> Your payment didn&apos;t go through. No money was taken. {retry.canRetry ? "Your spots are still held, so you can try again." : ""}
            </p>
          )}
          {retry.reason === "cancelled" && retry.canRetry && (
            <p className="mt-5 rounded-[14px] bg-volt p-4 font-semibold text-ink">Payment cancelled. Your spots are still held for a few more minutes.</p>
          )}
          {retry.canRetry && !expired ? (
            <>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <p className="font-bold">Booking {retry.code} · {retry.leadName}</p>
                <HoldTimer until={retry.holdExpiresAt} onExpire={() => setExpired(true)} />
              </div>
              <div className="mt-6"><PriceSummary pricing={retry.pricing} /></div>
              {payError && <p role="alert" className="mt-4 font-semibold text-danger">{payError}</p>}
              <Button
                size="lg"
                className="mt-6 w-full"
                loading={busy !== null}
                onClick={async () => {
                  setBusy("pay");
                  setPayError(null);
                  const res = await fetch(`/api/bookings/${retry.bookingId}/pay`, { method: "POST" });
                  const data = await res.json().catch(() => ({}));
                  if (!res.ok) {
                    setBusy(null);
                    setPayError(data.error ?? "Couldn't restart payment.");
                    if (res.status === 410) setExpired(true);
                    return;
                  }
                  await launch(data.checkout);
                }}
              >
                <Lock /> Retry payment · {formatINR(retry.pricing.totalPaise)}
              </Button>
            </>
          ) : (
            <div className="mt-6">
              <p className="text-lg">{retry.status === "confirmed" ? "This booking is already confirmed." : "This hold has expired and the spots went back on sale."}</p>
              <Button asChild className="mt-4"><Link href={`/events/${event.slug}/book`}>Start a new booking</Link></Button>
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ───────── main steps ───────── */
  return (
    <div ref={topRef} className="scroll-mt-28">
      <Progress step={step} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24, transition: { duration: 0.12 } }} transition={{ type: "spring", stiffness: 300, damping: 30 }}>
          {step === 0 && (
            <section aria-labelledby="s0" className="brutal bg-card p-6 md:p-8">
              <Header event={event} />
              <h2 id="s0" className="mt-8 text-5xl">How many runners?</h2>
              <p className="mt-1 text-muted-foreground">Up to {event.maxPerBooking} per booking. Everyone gets checked in with one QR.</p>
              <div className="mt-6 flex items-center justify-center gap-6">
                <Button variant="paper" size="icon" className="size-16" onClick={() => setQuantity(qty - 1)} disabled={qty <= 1} aria-label="Remove a runner">
                  <Minus />
                </Button>
                <output aria-live="polite" aria-label={`${qty} runners`} className="min-w-24 text-center font-display text-[7.5rem] leading-none tabular-nums text-volt [:root:not([data-theme=dark])_&]:text-foreground">
                  {qty}
                </output>
                <Button variant="primary" size="icon" className="size-16" onClick={() => setQuantity(qty + 1)} disabled={qty >= maxQty} aria-label="Add a runner">
                  <Plus />
                </Button>
              </div>
              {qty >= maxQty && maxQty > 0 && (
                <p className="mt-2 text-center text-sm font-semibold text-muted-foreground">
                  {maxQty < event.maxPerBooking ? (showSpots ? `Only ${maxQty} spots left.` : "That is all the spots we can offer right now.") : `Max ${event.maxPerBooking} per booking.`}
                </p>
              )}
              <ul className="mt-8 grid gap-3 sm:grid-cols-3" aria-label="Availability">
                {event.categories.map((c) => (
                  <li key={c.id} className="flex items-center justify-between rounded-[14px] border border-foreground/10 bg-background px-4 py-3">
                    <span className="font-display text-3xl">{c.name}</span>
                    <span className="text-right">
                      <span className="block font-bold">{formatINR(c.pricePaise)}</span>
                      <span className="text-xs font-bold uppercase text-muted-foreground">{c.remaining === 0 ? "Sold out" : showSpots ? `${c.remaining} left` : "Available"}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <Button size="lg" className="mt-8 w-full" onClick={() => goto(1)} disabled={maxQty === 0}>
                Runner details <ArrowRight />
              </Button>
            </section>
          )}

          {step === 1 && (
            <section aria-labelledby="s1">
              <h2 id="s1" className="text-5xl">Who&apos;s running?</h2>
              <p className="mt-1 text-muted-foreground">Runner 1 is the booking contact: tickets go to their email.</p>
              <div className="mt-6 flex flex-col gap-6">
                {attendees.map((a, i) => (
                  <fieldset key={i} className="brutal bg-card p-5 md:p-6">
                    <legend className="sr-only">Runner {i + 1}</legend>
                    <div className="mb-5 flex items-center justify-between gap-3">
                      <Sticker tone={i === 0 ? "volt" : "paper"} className="text-lg">
                        <Users className="size-4" /> Runner {i + 1}{i === 0 && " · Contact"}
                      </Sticker>
                      {i > 0 && (
                        <Button type="button" variant="ghost" size="sm" onClick={() => copyFromFirst(i)}>
                          <Copy /> Copy from runner 1
                        </Button>
                      )}
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                      {visible.map((f) => (
                        <AttendeeField
                          key={f.key}
                          f={f}
                          idx={i}
                          value={a[f.key]}
                          onChange={(v) => update(i, f.key, v)}
                          error={errors[`attendees.${i}.${f.key}`]}
                          cats={event.categories}
                          showSpots={showSpots}
                          catAvailable={(catId) => (counts[catId] ?? 0) < (event.categories.find((c) => c.id === catId)?.remaining ?? 0)}
                        />
                      ))}
                      {i === 0 && (
                        <>
                          <Field id="lead-email" label="Email" required error={errors["contact.email"]} help="Your tickets & QR land here">
                            <Input {...fieldAria("lead-email", errors["contact.email"], true)} type="email" inputMode="email" autoComplete="email" required value={contact.email} onChange={(e) => { setContact((c) => ({ ...c, email: e.target.value })); if (booking) resetBooking(); }} />
                          </Field>
                          <Field id="lead-phone" label="Phone" required error={errors["contact.phone"]} help="10-digit Indian mobile">
                            <Input {...fieldAria("lead-phone", errors["contact.phone"], true)} type="tel" inputMode="tel" autoComplete="tel" required placeholder="98765 43210" value={contact.phone} onChange={(e) => { setContact((c) => ({ ...c, phone: e.target.value })); if (booking) resetBooking(); }} />
                          </Field>
                        </>
                      )}
                    </div>
                  </fieldset>
                ))}
              </div>
              {Object.entries(errors).filter(([k]) => k.startsWith("cat.")).map(([k, v]) => (
                <p key={k} role="alert" className="mt-4 font-semibold text-danger">{v}</p>
              ))}
              {quoteError && <p role="alert" className="mt-4 font-semibold text-danger">{quoteError}</p>}
              <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                <Button variant="paper" onClick={() => goto(0)}><ArrowLeft /> Back</Button>
                <Button size="lg" onClick={toReview} loading={busy === "quote"}>Review booking <ArrowRight /></Button>
              </div>
            </section>
          )}

          {step === 2 && pricing && (
            <section aria-labelledby="s2" className="flex flex-col gap-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2 id="s2" className="text-5xl">Review & pay</h2>
                {booking && !expired && <HoldTimer until={booking.holdExpiresAt} onExpire={() => setExpired(true)} />}
              </div>
              {expired && (
                <p role="alert" className="rounded-[14px] bg-flare p-4 font-semibold text-ink">
                  Your 15-minute hold expired and the spots went back on sale. Tap Pay to try booking them again.
                </p>
              )}
              <div className="brutal bg-card p-5 md:p-6">
                <Header event={event} />
                <ul className="mt-5 divide-y-2 divide-dashed divide-border/40">
                  {attendees.map((a, i) => (
                    <li key={i} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="min-w-0 truncate font-semibold">{String(a.full_name ?? "")}{a.instagram ? <span className="ml-2 font-normal text-muted-foreground">@{String(a.instagram).replace(/^@/, "")}</span> : null}</span>
                      <span className="shrink-0 rounded-full bg-volt px-3 font-display text-xl text-ink">{event.categories.find((c) => c.id === a.run_category)?.name}</span>
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={() => goto(1)} className="mt-2 text-sm font-bold underline underline-offset-4">Edit runners</button>
              </div>
              <div className="brutal bg-card p-5 md:p-6">
                <h3 className="mb-4 text-3xl">Payment summary</h3>
                <PriceSummary pricing={pricing} />
                <p className="mt-3 text-sm text-muted-foreground">Final amount is calculated on our server from live prices.</p>
              </div>
              <label className="flex cursor-pointer items-start gap-3 font-semibold">
                <input id="agree" type="checkbox" checked={agree} onChange={(e) => { setAgree(e.target.checked); setPayError(null); }} className="mt-0.5 size-6 shrink-0 accent-[var(--volt)]" />
                <span>
                  I agree to the <Link href="/terms" target="_blank" className="underline">terms</Link> and <Link href="/refunds" target="_blank" className="underline">refund policy</Link>, and confirm every runner is fit to run.
                </span>
              </label>
              {payError && (
                <p role="alert" className="flex items-start gap-2 rounded-[14px] bg-danger-bg p-4 font-semibold text-ink">
                  <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden /> {payError}
                </p>
              )}
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                <Button variant="paper" onClick={() => goto(1)} disabled={busy !== null}><ArrowLeft /> Back</Button>
                <Button size="lg" onClick={pay} loading={busy === "pay" || busy === "verifying"} data-testid="pay">
                  <Lock /> {busy === "verifying" ? "Confirming…" : `Pay ${formatINR(pricing.totalPaise)}`}
                </Button>
              </div>
              <p className="text-center text-sm text-muted-foreground">Secured by Razorpay · UPI, cards, netbanking</p>
            </section>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Header({ event }: { event: EventInfo }) {
  return (
    <div>
      <p className="font-display text-lg tracking-widest text-muted-foreground">{formatEventDate(event.startsAt)} · {formatEventTime(event.startsAt)}</p>
      <p className="font-display text-4xl leading-none md:text-5xl">{event.title}</p>
      <p className="mt-1 text-sm font-semibold text-muted-foreground">{event.venueName}</p>
    </div>
  );
}
