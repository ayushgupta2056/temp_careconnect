import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/ui/misc";
import { getSettings } from "@/lib/services/settings";

export const metadata: Metadata = { title: "Refund and cancellation policy", alternates: { canonical: "/refunds" } };
export const dynamic = "force-dynamic";

const LAST_UPDATED = "30 November 2026";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12 border-t border-border pt-8">
      <h2 className="text-4xl md:text-5xl">{title}</h2>
      <div className="mt-4 space-y-4 text-lg leading-relaxed [&_a]:underline [&_a]:underline-offset-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">{children}</div>
    </section>
  );
}

export default async function RefundsPage() {
  const { supportEmail } = await getSettings();
  const mail = <a href={`mailto:${supportEmail}`}>{supportEmail}</a>;
  return (
    <Container className="max-w-3xl py-14">
      <p className="border-l-2 border-volt pl-4 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Draft — review before going live.</p>
      <h1 className="mt-6 text-6xl md:text-8xl">Refunds and cancellations</h1>
      <p className="mt-4 text-muted-foreground">Last updated {LAST_UPDATED}</p>

      <p className="mt-8 text-lg leading-relaxed">
        This policy applies to every booking made on this website. If an event page states a different cancellation policy, the event page applies to
        that event.
      </p>

      <Section title="If we cancel or reschedule">
        <ul>
          <li>If Chal Dod cancels an event for any reason, every attendee receives a <strong>full refund</strong>, including any fees, automatically. You do not need to ask.</li>
          <li>If we move an event to a new date, you can keep your place for the new date or ask for a full refund within 7 days of our announcement.</li>
          <li>Changes to the route, start time or venue on the same day are not grounds for a refund, but we will always tell you as early as possible.</li>
        </ul>
      </Section>

      <Section title="If you cancel">
        <ul>
          <li><strong>More than 48 hours before the start time:</strong> email {mail} with your booking ID (CHD-XXXXXX). We refund the ticket price to the original payment method. Payment gateway charges may be deducted.</li>
          <li><strong>Within 48 hours of the start time, or if you do not show up:</strong> tickets are non-refundable.</li>
          <li>For a group booking you can cancel some attendees and keep the others. The same rules apply per attendee.</li>
        </ul>
      </Section>

      <Section title="Transfers">
        <p>
          Can&apos;t make it? Until 48 hours before the start time you can transfer your place to someone else at no charge. Email {mail} with your
          booking ID and the new runner&apos;s name, age and Instagram handle.
        </p>
      </Section>

      <Section title="Failed or duplicate payments">
        <ul>
          <li>If money left your account but your booking was not confirmed, it is usually reversed automatically by your bank or Razorpay within 5–7 business days. If it is not, email us with the payment reference and we will refund it.</li>
          <li>If you were charged twice for the same booking, we refund the duplicate payment in full.</li>
        </ul>
      </Section>

      <Section title="How refunds are paid">
        <ul>
          <li>Refunds are issued only to the <strong>original payment method</strong> (UPI, card or bank account) through Razorpay. We cannot refund in cash or to a different account.</li>
          <li>We initiate approved refunds within 3 business days. The money usually reaches your account <strong>within 5–7 business days</strong> after that, depending on your bank.</li>
          <li>You receive an email when the refund is initiated. Keep your booking ID handy if you contact your bank.</li>
        </ul>
      </Section>

      <Section title="Weather and events beyond our control">
        <p>
          We run in light rain and heat. If an event is cancelled for safety reasons (for example severe weather, a government order or loss of permission
          for the venue), it counts as a cancellation by us and you receive a full refund.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          Refund questions: {mail}. Please include your booking ID. See also our <Link href="/terms">terms</Link> and{" "}
          <Link href="/contact">contact page</Link>.
        </p>
      </Section>
    </Container>
  );
}
