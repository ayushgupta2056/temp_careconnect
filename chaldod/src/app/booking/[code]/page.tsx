import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarPlus,
  Camera,
  CheckCircle2,
  Circle,
  Download,
  Hourglass,
  Loader2,
  Mail,
  MapPin,
  Navigation,
  ReceiptText,
  RotateCcw,
  Search,
  ShieldCheck,
  Undo2,
  XCircle,
} from "lucide-react";
import { BibCard } from "@/components/ticket/bib-card";
import { BibReveal } from "@/components/ticket/bib-reveal";
import { PaymentPoller } from "@/components/ticket/payment-poller";
import { Button } from "@/components/ui/button";
import { Container, Sticker } from "@/components/ui/misc";
import { env } from "@/lib/env";
import { formatINR } from "@/lib/money";
import { qrDataUrl } from "@/lib/qr";
import { signQrToken } from "@/lib/qr-token";
import type { BookingDetail } from "@/lib/services/bookings";
import { getSettings } from "@/lib/services/settings";
import { checkinsForBooking, loadTicket, mapsLink, ticketLinks, venueLine } from "@/lib/tickets";
import { cn, formatDateTime, formatEventDate, formatEventTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Generic on purpose: the title must not leak booking details to link previews. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: "Your booking", robots: { index: false, follow: false }, referrer: "no-referrer" };
}

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export default async function BookingPage(props: PageProps<"/booking/[code]">) {
  const [{ code: rawCode }, sp] = await Promise.all([props.params, props.searchParams]);
  const code = decodeURIComponent(rawCode).toUpperCase();
  const detail = await loadTicket(code, first(sp.t));
  if (!detail) return <FindYourBooking />;
  const isNew = first(sp.new) === "1";

  const supportEmail = (await getSettings().catch(() => null))?.supportEmail || env.supportEmail;
  const { booking } = detail;
  switch (booking.status) {
    case "confirmed":
      return <Confirmed d={detail} isNew={isNew} supportEmail={supportEmail} />;
    case "pending":
    case "paid":
      return booking.status === "paid" && booking.reviewReason ? (
        <StatusScreen tone="sky" icon={<ShieldCheck />} kicker={booking.code} title="Payment received" d={detail}>
          <p>We received your payment and are reviewing it. We&apos;ll email your ticket to <strong>{booking.contactEmail}</strong> as soon as it&apos;s sorted, usually within a few hours.</p>
          <SupportLine email={supportEmail} code={booking.code} />
        </StatusScreen>
      ) : (
        <StatusScreen tone="warning" icon={<Loader2 className="animate-spin motion-reduce:animate-none" />} kicker={booking.code} title="Confirming your payment…" d={detail}>
          <p>Hang tight, this usually takes a few seconds. Please don&apos;t pay again.</p>
          <PaymentPoller />
        </StatusScreen>
      );
    case "failed": {
      const holdValid = !booking.holdReleased && booking.holdExpiresAt > new Date();
      return (
        <StatusScreen tone="danger" icon={<XCircle />} kicker={booking.code} title="Payment failed" d={detail}>
          <p>The payment didn&apos;t go through. If money was deducted, it&apos;s usually reversed by your bank within 5–7 working days, or confirmed here automatically.</p>
          {holdValid ? (
            <>
              <p className="font-semibold">Your spots are still held until {formatEventTime(booking.holdExpiresAt)}.</p>
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href={`/events/${detail.event.slug}/book?retry=${booking.id}`}>
                  <RotateCcw aria-hidden /> Retry payment
                </Link>
              </Button>
            </>
          ) : (
            <Button asChild size="lg" variant="paper" className="w-full sm:w-auto">
              <Link href={`/events/${detail.event.slug}`}>
                Book again <ArrowRight aria-hidden />
              </Link>
            </Button>
          )}
        </StatusScreen>
      );
    }
    case "expired":
      return (
        <StatusScreen tone="warning" icon={<Hourglass />} kicker={booking.code} title="Your hold expired" d={detail}>
          <p>We hold spots for 15 minutes while you pay, and this one timed out before payment was completed. Nothing was charged.</p>
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href={`/events/${detail.event.slug}`}>
              Back to {detail.event.title} <ArrowRight aria-hidden />
            </Link>
          </Button>
          <SupportLine email={supportEmail} code={booking.code} note="Money deducted anyway?" />
        </StatusScreen>
      );
    case "refunded":
      return (
        <StatusScreen tone="sky" icon={<Undo2 />} kicker={booking.code} title="Booking refunded" d={detail}>
          <p>This booking was refunded to your original payment method. Refunds usually show up within 5–7 working days. This ticket is no longer valid for check-in.</p>
          <SupportLine email={supportEmail} code={booking.code} />
        </StatusScreen>
      );
    case "cancelled":
      return (
        <StatusScreen tone="danger" icon={<XCircle />} kicker={booking.code} title="Booking cancelled" d={detail}>
          <p>This booking has been cancelled and its ticket is no longer valid for check-in.</p>
          <SupportLine email={supportEmail} code={booking.code} />
        </StatusScreen>
      );
  }
}

/* ───────────────────────── confirmed ───────────────────────── */

async function Confirmed({ d, isNew, supportEmail }: { d: BookingDetail; isNew: boolean; supportEmail: string }) {
  const { booking, event, attendees } = d;
  const [qr, checkins] = await Promise.all([qrDataUrl(signQrToken(booking.code, env.qrSecret), 512), checkinsForBooking(booking.id)]);
  const links = ticketLinks(booking.code, "");
  const maps = mapsLink(event);
  const venue = venueLine(event);
  const p = booking.pricing;
  const checkedCount = attendees.filter((a) => checkins.has(a.id)).length;

  return (
    <>
      <section className="grain relative overflow-hidden border-b-2 border-border bg-ink text-paper">
        <Container className="relative max-w-3xl py-8 sm:py-12">
          <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.2em] text-paper/80">
            <CheckCircle2 className="size-4" aria-hidden /> Booking confirmed · {booking.code}
          </p>
          <h1 className="mt-4 text-[clamp(4.5rem,22vw,9rem)] uppercase leading-[0.82]">You&apos;re in</h1>
          <p className="mt-4 max-w-xl text-lg text-paper/90">
            {booking.quantity === 1 ? "Your spot is" : `${booking.quantity} spots are`} locked for {event.title}. We&apos;ve emailed your ticket to{" "}
            <span className="break-all underline decoration-2 underline-offset-2">{booking.contactEmail}</span>.
          </p>
        </Container>
      </section>

      <Container className="max-w-3xl space-y-8 py-8 sm:py-12">
        <BibReveal animate={isNew}>
          <BibCard code={booking.code} qrSrc={qr} eventTitle={event.title} startsAt={event.startsAt} venue={venue} leadName={booking.contactName} quantity={booking.quantity} />
        </BibReveal>

        <div className="grid gap-3 sm:grid-cols-3">
          <Button asChild size="lg" className="w-full">
            <a href={links.ticketPng} download={`chaldod-${booking.code}.png`}>
              <Download aria-hidden /> Download ticket
            </a>
          </Button>
          <Button asChild size="lg" variant="paper" className="w-full">
            <a href={links.calendar} download={`chaldod-${booking.code}.ics`}>
              <CalendarPlus aria-hidden /> Add to calendar
            </a>
          </Button>
          <Button asChild size="lg" variant="paper" className="w-full">
            <a href={maps} target="_blank" rel="noopener noreferrer">
              <Navigation aria-hidden /> Open in Maps
            </a>
          </Button>
        </div>

        <p className="brutal-sm flex items-start gap-3 bg-card p-4">
          <Camera className="mt-0.5 size-6 shrink-0" aria-hidden />
          <span>
            <strong>Screenshot this</strong>, or find it again any time at{" "}
            <Link href="/my-booking" className="font-bold underline decoration-2 underline-offset-2">
              /my-booking
            </Link>{" "}
            with your email and booking ID.
          </span>
        </p>

        <section aria-labelledby="runners-h" className="brutal bg-card p-5 sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 id="runners-h" className="text-4xl">
              {attendees.length === 1 ? "Runner" : `Runners (${attendees.length})`}
            </h2>
            {checkedCount > 0 && (
              <Sticker tone="success">
                {checkedCount}/{attendees.length} checked in
              </Sticker>
            )}
          </div>
          <ul className="mt-4 divide-y-2 divide-dashed divide-border/30">
            {attendees.map((a) => {
              const c = checkins.get(a.id);
              return (
                <li key={a.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-lg font-bold">{a.fullName}</p>
                    <p className={cn("flex items-center gap-1.5 text-sm", c ? "font-semibold text-success" : "text-muted-foreground")}>
                      {c ? <CheckCircle2 className="size-4" aria-hidden /> : <Circle className="size-4" aria-hidden />}
                      {c ? `Checked in at ${formatEventTime(c.at)}` : "Not checked in yet"}
                    </p>
                  </div>
                  <Sticker tone="paper" className="shrink-0">
                    {a.categoryName}
                  </Sticker>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="grid gap-8 md:grid-cols-2">
          <section aria-labelledby="pay-h" className="brutal bg-card p-5 sm:p-7">
            <h2 id="pay-h" className="flex items-center gap-2 text-4xl">
              <ReceiptText className="size-7" aria-hidden /> Payment
            </h2>
            <dl className="mt-4 space-y-2">
              {p.lines.map((l) => (
                <Row key={l.categoryId} label={`${l.name} × ${l.quantity}`} value={formatINR(l.lineTotalPaise)} />
              ))}
              {p.convenienceFeePaise > 0 && <Row label="Convenience fee" value={formatINR(p.convenienceFeePaise)} />}
              {p.gstPaise > 0 && <Row label="GST" value={formatINR(p.gstPaise)} />}
              {p.gatewayFeePaise > 0 && <Row label="Payment gateway fee" value={formatINR(p.gatewayFeePaise)} />}
              <div className="flex items-baseline justify-between gap-3 border-t-2 border-border pt-3">
                <dt className="font-display text-2xl">Total paid</dt>
                <dd className="font-display text-3xl">{formatINR(booking.totalPaise)}</dd>
              </div>
            </dl>
            {booking.confirmedAt && <p className="mt-3 text-sm text-muted-foreground">Confirmed {formatDateTime(booking.confirmedAt)} IST</p>}
          </section>

          <section aria-labelledby="venue-h" className="brutal bg-card p-5 sm:p-7">
            <h2 id="venue-h" className="flex items-center gap-2 text-4xl">
              <MapPin className="size-7" aria-hidden /> Getting there
            </h2>
            <p className="mt-4 text-lg font-bold">{formatEventDate(event.startsAt, { year: "numeric" })} · {formatEventTime(event.startsAt)} IST</p>
            <p className="mt-1">{venue}</p>
            <a href={maps} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-1.5 font-bold underline decoration-2 underline-offset-2">
              Open in Google Maps <ArrowRight className="size-4" aria-hidden />
            </a>
            <p className="mt-3 text-sm text-muted-foreground">Arrive 30 minutes before flag-off. One QR checks in your whole group.</p>
          </section>
        </div>

        <SupportLine email={supportEmail} code={booking.code} />
      </Container>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

/* ───────────────────────── other states ───────────────────────── */

const TONE = { warning: "bg-warning-bg", danger: "bg-danger-bg", sky: "bg-sky" } as const;

function StatusScreen({
  tone,
  icon,
  kicker,
  title,
  d,
  children,
}: {
  tone: keyof typeof TONE;
  icon: React.ReactNode;
  kicker: string;
  title: string;
  d: BookingDetail;
  children: React.ReactNode;
}) {
  return (
    <Container className="max-w-2xl py-10 sm:py-16">
      <div className="brutal overflow-hidden bg-card">
        <div className={cn("flex items-center gap-4 border-b-2 border-ink px-5 py-5 text-ink sm:px-7", TONE[tone])}>
          <span className="grid size-14 shrink-0 place-items-center rounded-md border-2 border-ink bg-white [&_svg]:size-7">{icon}</span>
          <div className="min-w-0">
            <p className="font-display text-lg tracking-widest">{kicker}</p>
            <h1 className="text-5xl sm:text-6xl">{title}</h1>
          </div>
        </div>
        <div className="space-y-4 px-5 py-6 text-lg sm:px-7">
          <p className="text-base text-muted-foreground">
            <strong className="text-foreground">{d.event.title}</strong> · {formatEventDate(d.event.startsAt)} · {d.booking.quantity} {d.booking.quantity === 1 ? "runner" : "runners"} · {formatINR(d.booking.totalPaise)}
          </p>
          {children}
        </div>
      </div>
    </Container>
  );
}

function SupportLine({ email, code, note = "Need a hand?" }: { email: string; code: string; note?: string }) {
  return (
    <p className="flex items-start gap-2 text-base text-muted-foreground">
      <Mail className="mt-0.5 size-5 shrink-0" aria-hidden />
      <span>
        {note} Email{" "}
        <a className="font-bold text-foreground underline decoration-2 underline-offset-2" href={`mailto:${email}?subject=${encodeURIComponent(`Booking ${code}`)}`}>
          {email}
        </a>{" "}
        with your booking ID.
      </span>
    </p>
  );
}

function FindYourBooking() {
  return (
    <Container className="max-w-xl py-14 sm:py-20">
      <div className="brutal relative bg-card p-6 text-center sm:p-10">
        <div className="mx-auto grid size-16 place-items-center rounded-md bg-ink text-paper">
          <Search className="size-8" aria-hidden />
        </div>
        <h1 className="mt-5 text-6xl">Find your booking</h1>
        <p className="mx-auto mt-3 max-w-sm text-lg text-muted-foreground">
          This link is missing its access key or has expired. Use the link from your confirmation email, or look your ticket up with your email and booking ID.
        </p>
        <Button asChild size="lg" className="mt-6 w-full sm:w-auto">
          <Link href="/my-booking">
            Look up my booking <ArrowRight aria-hidden />
          </Link>
        </Button>
        <p className="mt-6 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <AlertTriangle className="size-4" aria-hidden /> Never share your ticket link: it contains your check-in QR.
        </p>
      </div>
    </Container>
  );
}
