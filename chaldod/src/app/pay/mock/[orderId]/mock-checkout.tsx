"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Building2, ChevronDown, CreditCard, FlaskConical, Lock, Smartphone, X } from "lucide-react";
import { verifyPayment } from "@/components/booking/checkout";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { mockCancel, mockFail, mockPay, type MockResult } from "./actions";

const METHODS = [
  { id: "upi", label: "UPI", icon: Smartphone, hint: "GPay, PhonePe, Paytm" },
  { id: "card", label: "Card", icon: CreditCard, hint: "Visa, Mastercard, RuPay" },
  { id: "netbanking", label: "Netbanking", icon: Building2, hint: "All major banks" },
];

export function MockCheckout(p: {
  orderId: string;
  amount: string;
  eventTitle: string;
  code: string;
  email: string;
  quantity: number;
  holdExpiresAt: string;
  alreadyPaid: boolean;
  closed: boolean;
  ticketHref: string;
}) {
  const [method, setMethod] = useState("upi");
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handle = (r: MockResult) => {
    if (r.kind === "error") {
      setError(r.message);
      setStatus(null);
    } else if (r.kind === "redirect") {
      window.location.assign(r.to);
    } else {
      setStatus("Verifying payment…");
      verifyPayment(r.response)
        .then((to) => window.location.assign(to))
        .catch((e: Error) => {
          setError(e.message);
          setStatus(null);
        });
    }
  };
  const run = (fn: () => Promise<MockResult>, label: string) => {
    setError(null);
    setStatus(label);
    start(async () => handle(await fn()));
  };

  if (p.closed || p.alreadyPaid) {
    return (
      <Shell>
        <div className="p-6 text-center">
          <p className="font-display text-5xl">{p.closed ? "Tab closed" : "Already paid"}</p>
          <p className="mt-3 text-muted-foreground">
            {p.closed
              ? "Simulated: you paid, then closed the tab before coming back. The webhook confirmed your booking anyway: check the email outbox, or open your ticket."
              : "This order has been paid."}
          </p>
          <Button asChild className="mt-6 w-full">
            <Link href={p.ticketHref}>Open my ticket</Link>
          </Button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="flex items-start justify-between gap-4 border-b border-foreground/10 p-5">
        <div>
          <p className="font-display text-sm tracking-widest text-muted-foreground">Chal Dod</p>
          <p className="font-display text-3xl leading-none">{p.eventTitle}</p>
          <p className="mt-1 text-sm text-muted-foreground">{p.quantity} {p.quantity === 1 ? "runner" : "runners"} · {p.code}</p>
        </div>
        <p className="font-display text-4xl leading-none">{p.amount}</p>
      </div>

      <fieldset className="flex flex-col gap-2 p-5" disabled={pending}>
        <legend className="mb-2 text-sm font-bold uppercase tracking-wide">Pay with</legend>
        {METHODS.map((m) => (
          <label key={m.id} className={cn("flex cursor-pointer items-center gap-3 rounded-[14px] border border-foreground/15 bg-card p-3 transition", method === m.id && "border-volt bg-volt text-ink")}>
            <input type="radio" name="method" value={m.id} checked={method === m.id} onChange={() => setMethod(m.id)} className="size-5 accent-ink" />
            <m.icon className="size-5" aria-hidden />
            <span className="font-bold">{m.label}</span>
            <span className={cn("ml-auto text-sm", method === m.id ? "text-ink/80" : "text-muted-foreground")}>{m.hint}</span>
          </label>
        ))}
      </fieldset>

      <div className="flex flex-col gap-3 px-5 pb-5">
        {error && <p role="alert" className="rounded-lg border-2 border-danger bg-danger-bg/50 p-3 text-sm font-semibold text-ink">{error}</p>}
        <Button size="lg" loading={pending && status?.startsWith("Pay")} onClick={() => run(() => mockPay(p.orderId, "normal"), "Paying…")} disabled={pending} data-testid="mock-pay">
          <Lock /> Pay {p.amount}
        </Button>
        {status && <p className="text-center text-sm font-semibold" aria-live="polite">{status}</p>}
        <details className="brutal-sm bg-muted/60 p-3 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-bold">
            Simulate edge cases <ChevronDown className="size-4" aria-hidden />
          </summary>
          <div className="mt-3 grid gap-2">
            <Button size="sm" variant="danger" disabled={pending} onClick={() => run(() => mockFail(p.orderId), "Failing…")} data-testid="mock-fail">
              Payment fails (bank declined)
            </Button>
            <Button size="sm" variant="paper" disabled={pending} onClick={() => run(() => mockPay(p.orderId, "webhook_only"), "Paying…")}>
              Pay, then close the tab (webhook only)
            </Button>
            <Button size="sm" variant="paper" disabled={pending} onClick={() => run(() => mockPay(p.orderId, "callback_only"), "Paying…")}>
              Pay, webhook delayed (callback only)
            </Button>
            <Button size="sm" variant="paper" disabled={pending} onClick={() => run(() => mockPay(p.orderId, "wrong_amount"), "Paying…")}>
              Captured amount mismatch (must be flagged)
            </Button>
          </div>
        </details>
        <button type="button" onClick={() => run(() => mockCancel(p.orderId), "Closing…")} disabled={pending} className="mx-auto inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-bold hover:bg-muted">
          <X className="size-4" aria-hidden /> Cancel payment
        </button>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="grid min-h-dvh place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-4 flex items-center justify-center gap-2 rounded-full bg-warning-bg px-4 py-2 text-center text-sm font-bold text-ink">
          <FlaskConical className="size-5 shrink-0" aria-hidden /> TEST MODE: mock gateway, no real money moves
        </div>
        <div className="brutal overflow-hidden bg-card">{children}</div>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
          <Lock className="size-4" aria-hidden /> Signed exactly like Razorpay (HMAC-SHA256)
        </p>
      </div>
    </main>
  );
}
