import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, inArray, or } from "drizzle-orm";
import { AlertTriangle, ArrowLeft, CheckCircle2 } from "lucide-react";
import { requirePageRole } from "@/lib/auth/session";
import { getDb, schema as s } from "@/lib/db";
import { getBookingByCode } from "@/lib/services/bookings";
import { getFormFields } from "@/lib/services/events";
import { formatINR } from "@/lib/money";
import type { FormField } from "@/lib/form-schema";
import { formatDateTime } from "@/lib/utils";
import { PageHeader } from "../../../_components/page-header";
import { StatusPill } from "../../../_components/status";
import { BookingActions } from "../../../_components/booking-actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Booking" };

function fmtAnswer(f: FormField | undefined, v: unknown): string {
  if (v === undefined || v === null || v === "") return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (f?.type === "date" && typeof v === "string") return v;
  if (Array.isArray(v)) return v.join(", ");
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function Section({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="brutal-sm bg-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-3xl">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function DL({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-4 gap-y-1.5 text-sm">
      {items.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="min-w-0 break-words font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function BookingDetailPage({ params }: { params: Promise<{ code: string }> }) {
  await requirePageRole("admin");
  const { code } = await params;
  const clean = decodeURIComponent(code).trim().toUpperCase();
  if (!/^CHD-[A-Z0-9]{4,10}$/.test(clean)) notFound();
  const detail = await getBookingByCode(clean);
  if (!detail) notFound();
  const { booking: b, event, attendees } = detail;
  const db = await getDb();
  const [fields, payments, checkins] = await Promise.all([
    getFormFields(b.eventId, b.formVersion),
    db.select().from(s.payments).where(eq(s.payments.bookingId, b.id)).orderBy(asc(s.payments.createdAt)),
    db.select().from(s.checkins).where(eq(s.checkins.bookingId, b.id)),
  ]);
  const paymentIds = payments.map((p) => p.id);
  const log = await db
    .select()
    .from(s.auditLog)
    .where(
      or(
        and(eq(s.auditLog.entity, "booking"), eq(s.auditLog.entityId, b.id)),
        paymentIds.length ? and(eq(s.auditLog.entity, "payment"), inArray(s.auditLog.entityId, paymentIds)) : undefined,
      ),
    )
    .orderBy(desc(s.auditLog.at), desc(s.auditLog.id))
    .limit(200);
  const ciByAttendee = new Map(checkins.map((c) => [c.attendeeId, c]));
  const customFields = fields.filter((f) => !f.builtin);
  const p = b.pricing;

  return (
    <>
      <PageHeader
        kicker={<Link href="/admin/attendees?status=all" className="inline-flex items-center gap-1 hover:underline"><ArrowLeft className="size-4" aria-hidden /> Attendees</Link>}
        title={<span className="font-mono text-4xl tracking-normal sm:text-5xl">{b.code}</span>}
      >
        <BookingActions bookingId={b.id} status={b.status} hasReview={!!b.reviewReason} email={b.contactEmail} />
      </PageHeader>

      <div className="-mt-3 mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <StatusPill status={b.status} />
        <Link href={`/admin/events/${event.id}`} className="font-semibold hover:underline">{event.title}</Link>
        <span className="text-muted-foreground">{formatDateTime(event.startsAt)} IST</span>
        <span className="text-muted-foreground">Form v{b.formVersion}</span>
      </div>

      {b.reviewReason && (
        <div role="alert" className="brutal-sm mb-5 flex items-start gap-3 bg-danger-bg p-4 text-ink">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div>
            <p className="font-bold">Needs review</p>
            <p className="font-mono text-sm">{b.reviewReason}</p>
          </div>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="flex min-w-0 flex-col gap-5">
          <Section title={`Runners (${attendees.length})`} aside={<span className="text-sm text-muted-foreground">{checkins.length}/{attendees.length} checked in</span>}>
            <ol className="flex flex-col gap-3">
              {attendees.map((a) => {
                const ci = ciByAttendee.get(a.id);
                const answers = a.answers ?? {};
                const known = new Set(customFields.map((f) => f.key));
                const extra = Object.keys(answers).filter((k) => !known.has(k));
                return (
                  <li key={a.id} className="rounded-md border-2 border-border p-3">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold">
                        <span className="mr-2 text-muted-foreground">#{a.position}</span>
                        {a.fullName}
                        {a.position === 1 && <span className="ml-2 text-xs font-bold uppercase text-muted-foreground">Lead</span>}
                      </p>
                      {ci ? (
                        <span className="inline-flex items-center gap-1 rounded-md border-2 border-ink bg-success-bg px-2 py-0.5 text-xs font-bold text-ink">
                          <CheckCircle2 className="size-3.5" aria-hidden /> In · {formatDateTime(ci.at)} · {ci.byLabel}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">Not checked in</span>
                      )}
                    </div>
                    <DL
                      items={[
                        ...fields
                          .filter((f) => f.builtin && !f.hidden && f.key !== "full_name")
                          .map((f): [string, React.ReactNode] => [
                            f.label,
                            f.key === "run_category" ? a.categoryName : f.key === "age" ? (a.age ?? "—") : f.key === "instagram" ? (a.instagram ? `@${a.instagram}` : "—") : "—",
                          ]),
                        ...customFields.map((f): [string, React.ReactNode] => [f.label, fmtAnswer(f, answers[f.key])]),
                        ...extra.map((k): [string, React.ReactNode] => [`${k} (not in form v${b.formVersion})`, fmtAnswer(undefined, answers[k])]),
                      ]}
                    />
                  </li>
                );
              })}
            </ol>
          </Section>

          <Section title="Payments">
            {payments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No payment attempts yet.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {payments.map((pay) => (
                  <li key={pay.id} className="rounded-md border-2 border-border p-3">
                    <DL
                      items={[
                        ["Status", <StatusPill key="s" kind="payment" status={pay.status} />],
                        ["Provider", pay.provider],
                        ["Order ID", <span key="o" className="font-mono text-xs">{pay.orderId}</span>],
                        ["Payment ID", <span key="p" className="font-mono text-xs">{pay.paymentId ?? "—"}</span>],
                        ["Amount", formatINR(pay.amountPaise)],
                        ["Captured", pay.capturedAmountPaise != null ? formatINR(pay.capturedAmountPaise) : "—"],
                        ["Method", pay.method ?? "—"],
                        ...(pay.errorReason ? ([["Error", pay.errorReason]] as [string, React.ReactNode][]) : []),
                        ["Created", formatDateTime(pay.createdAt)],
                      ]}
                    />
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Section title="Booking">
            <DL
              items={[
                ["Lead", b.contactName],
                ["Email", <a key="e" className="underline-offset-4 hover:underline" href={`mailto:${b.contactEmail}`}>{b.contactEmail}</a>],
                ["Phone", <a key="p" className="underline-offset-4 hover:underline" href={`tel:${b.contactPhone}`}>{b.contactPhone}</a>],
                ["Quantity", b.quantity],
                ["Created", formatDateTime(b.createdAt)],
                ["Hold until", `${formatDateTime(b.holdExpiresAt)}${b.holdReleased ? " (released)" : ""}`],
                ["Confirmed", b.confirmedAt ? formatDateTime(b.confirmedAt) : "—"],
                ["Email sent", b.emailSentAt ? formatDateTime(b.emailSentAt) : "—"],
              ]}
            />
          </Section>

          <Section title="Price">
            <table className="w-full text-sm">
              <caption className="sr-only">Price breakdown</caption>
              <tbody>
                {(p?.lines ?? []).map((l) => (
                  <tr key={l.categoryId}>
                    <th scope="row" className="py-1 text-left font-normal">{l.quantity} × {l.name} @ {formatINR(l.unitPricePaise)}</th>
                    <td className="py-1 text-right tabular-nums">{formatINR(l.lineTotalPaise)}</td>
                  </tr>
                ))}
                <tr className="border-t border-border/30"><th scope="row" className="py-1 text-left font-normal">Subtotal</th><td className="py-1 text-right tabular-nums">{formatINR(b.subtotalPaise)}</td></tr>
                {b.feePaise > 0 && <tr><th scope="row" className="py-1 text-left font-normal">Convenience fee</th><td className="py-1 text-right tabular-nums">{formatINR(b.feePaise)}</td></tr>}
                {b.taxPaise > 0 && <tr><th scope="row" className="py-1 text-left font-normal">GST</th><td className="py-1 text-right tabular-nums">{formatINR(b.taxPaise)}</td></tr>}
                {b.gatewayFeePaise > 0 && <tr><th scope="row" className="py-1 text-left font-normal">Payment gateway fee</th><td className="py-1 text-right tabular-nums">{formatINR(b.gatewayFeePaise)}</td></tr>}
                <tr className="border-t-2 border-border font-bold"><th scope="row" className="py-1.5 text-left">Total paid</th><td className="py-1.5 text-right tabular-nums">{formatINR(b.totalPaise)}</td></tr>
                <tr className="text-muted-foreground"><th scope="row" className="py-1 text-left font-normal">Est. Razorpay cost</th><td className="py-1 text-right tabular-nums">−{formatINR(b.estimatedGatewayCostPaise)}</td></tr>
                <tr className="text-muted-foreground"><th scope="row" className="py-1 text-left font-normal">Net to club</th><td className="py-1 text-right tabular-nums">{formatINR(b.totalPaise - b.estimatedGatewayCostPaise)}</td></tr>
              </tbody>
            </table>
          </Section>

          <Section title="Timeline">
            {log.length === 0 ? (
              <p className="text-sm text-muted-foreground">No audit entries.</p>
            ) : (
              <ol className="relative flex flex-col gap-3 border-l-2 border-border/40 pl-4">
                {log.map((e) => (
                  <li key={e.id} className="relative text-sm">
                    <span aria-hidden className="absolute -left-[1.4rem] top-1.5 size-2.5 rounded-full border-2 border-border bg-background" />
                    <p className="font-semibold">
                      {e.action === "status" ? <>Status {e.fromStatus ?? "—"} → <span className="uppercase">{e.toStatus}</span></> : e.action.replace(/_/g, " ")}
                    </p>
                    <p className="text-xs text-muted-foreground">{formatDateTime(e.at)} · {e.actor}</p>
                    {e.meta && Object.keys(e.meta).length > 0 && (
                      <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-all rounded-md bg-muted px-2 py-1 font-mono text-[11px]">{JSON.stringify(e.meta, null, 1)}</pre>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </div>
      </div>
    </>
  );
}
