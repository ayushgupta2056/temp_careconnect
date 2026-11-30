"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Ban, CheckCheck, MailCheck, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/field";
import { cancelBooking, clearReviewFlag, markRefunded, resendConfirmationAction } from "../_actions/bookings";
import { run } from "../_lib/client";

export function BookingActions({ bookingId, status, hasReview, email }: { bookingId: string; status: string; hasReview: boolean; email: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [refundOpen, setRefundOpen] = useState(false);
  const [note, setNote] = useState("");
  const act = (p: () => Promise<{ ok: boolean }>) =>
    start(async () => {
      const r = await p();
      if (r.ok) router.refresh();
    });

  return (
    <div className="flex flex-wrap gap-2">
      {status === "confirmed" && (
        <Button size="sm" variant="paper" disabled={pending} onClick={() => act(() => run(resendConfirmationAction(bookingId)))} title={`Send again to ${email}`}>
          <MailCheck aria-hidden /> Resend email
        </Button>
      )}
      {(status === "confirmed" || status === "paid") && (
        <Button size="sm" variant="paper" disabled={pending} onClick={() => setRefundOpen(true)}>
          <Undo2 aria-hidden /> Mark refunded
        </Button>
      )}
      {(status === "pending" || status === "failed") && (
        <Button
          size="sm"
          variant="danger"
          disabled={pending}
          onClick={() => {
            if (confirm("Cancel this booking and release its seats?")) act(() => run(cancelBooking(bookingId)));
          }}
        >
          <Ban aria-hidden /> Cancel booking
        </Button>
      )}
      {hasReview && (
        <Button size="sm" variant="paper" disabled={pending} onClick={() => act(() => run(clearReviewFlag(bookingId)))}>
          <CheckCheck aria-hidden /> Clear review flag
        </Button>
      )}

      <Dialog open={refundOpen} onOpenChange={setRefundOpen}>
        <DialogContent title="Mark as refunded" description="This only updates Chal Dod's records." className="max-w-lg">
          <div className="flex flex-col gap-4">
            <ul className="list-disc space-y-1 pl-5 text-sm">
              <li>The booking status becomes <strong>refunded</strong> and its QR stops working.</li>
              <li>{status === "confirmed" ? "Its seats go back on sale." : "Any seats it still holds are released."}</li>
              <li><strong>The money is not returned automatically.</strong> Issue the refund in the Razorpay dashboard (Payments → select payment → Refund).</li>
            </ul>
            <Field id="refund-note" label="Internal note" help="e.g. Razorpay refund ID, reason">
              <Textarea id="refund-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3} className="min-h-20" />
            </Field>
            <div className="flex justify-end gap-2">
              <DialogClose asChild>
                <Button variant="ghost" size="sm">Keep booking</Button>
              </DialogClose>
              <Button
                variant="danger"
                size="sm"
                loading={pending}
                onClick={() =>
                  start(async () => {
                    const r = await run(markRefunded(bookingId, note));
                    if (r.ok) {
                      setRefundOpen(false);
                      router.refresh();
                    }
                  })
                }
              >
                Mark refunded
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
