"use client";

import { Loader2, MailCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Re-renders the server page every few seconds until the booking leaves pending/paid. */
export function PaymentPoller({ intervalMs = 3000, maxMs = 120_000 }: { intervalMs?: number; maxMs?: number }) {
  const router = useRouter();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const started = Date.now();
    const id = window.setInterval(() => {
      if (Date.now() - started >= maxMs) {
        window.clearInterval(id);
        setTimedOut(true);
        return;
      }
      if (document.visibilityState === "visible") router.refresh();
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [router, intervalMs, maxMs]);

  if (timedOut) {
    return (
      <div role="status" className="brutal-sm flex items-start gap-3 bg-sky p-4 text-ink">
        <MailCheck className="mt-0.5 size-6 shrink-0" aria-hidden />
        <p>
          <strong>Still waiting on the bank.</strong> No need to stay here: as soon as the payment lands we&apos;ll confirm your spot automatically and email your ticket.
          Paid twice by mistake? Don&apos;t worry, duplicates are refunded.
        </p>
      </div>
    );
  }
  return (
    <p role="status" aria-live="polite" className="flex items-center gap-2 font-semibold text-muted-foreground">
      <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />
      Checking every few seconds…
    </p>
  );
}
