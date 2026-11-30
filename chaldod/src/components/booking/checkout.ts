"use client";

/** Client-side checkout launcher. Same contract for the mock gateway and Razorpay Standard Checkout. */
export type CheckoutParams = {
  provider: "mock" | "razorpay";
  keyId: string;
  orderId: string;
  amountPaise: number;
  currency: "INR";
  bookingId: string;
  bookingCode: string;
  holdExpiresAt: string;
  prefill: { name: string; email: string; contact: string };
  description: string;
};

type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayInstance = { open(): void; on(evt: "payment.failed", cb: (r: { error?: { description?: string } }) => void): void };
declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => RazorpayInstance;
  }
}

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Couldn't load the payment window. Check your connection and try again."));
    document.body.appendChild(s);
  });
}

export async function verifyPayment(r: RazorpayResponse): Promise<string> {
  const res = await fetch("/api/payments/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(r) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "We couldn't verify your payment.");
  return data.redirect as string;
}

export async function openCheckout(
  p: CheckoutParams,
  cb: { onDismiss: () => void; onFailed: (msg: string) => void; onVerifying: () => void },
) {
  if (p.provider === "mock") {
    window.location.assign(`/pay/mock/${encodeURIComponent(p.orderId)}`);
    return;
  }
  await loadRazorpay();
  const rzp = new window.Razorpay!({
    key: p.keyId,
    amount: p.amountPaise,
    currency: p.currency,
    order_id: p.orderId,
    name: "Chal Dod",
    description: p.description,
    prefill: p.prefill,
    notes: { booking_code: p.bookingCode },
    theme: { color: "#D4FF3A" },
    retry: { enabled: true, max_count: 3 },
    handler: async (r: RazorpayResponse) => {
      cb.onVerifying();
      try {
        window.location.assign(await verifyPayment(r));
      } catch (e) {
        // The webhook will still confirm the booking if money was captured.
        cb.onFailed(e instanceof Error ? e.message : "Payment verification failed.");
      }
    },
    modal: { ondismiss: cb.onDismiss, confirm_close: true },
  });
  rzp.on("payment.failed", (r) => cb.onFailed(r.error?.description ?? "Payment failed. You can try again."));
  rzp.open();
}
