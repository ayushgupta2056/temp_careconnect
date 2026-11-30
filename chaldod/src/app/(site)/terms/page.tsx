import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/ui/misc";
import { getSettings } from "@/lib/services/settings";

export const metadata: Metadata = { title: "Terms and conditions", alternates: { canonical: "/terms" } };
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

export default async function TermsPage() {
  const { supportEmail } = await getSettings();
  return (
    <Container className="max-w-3xl py-14">
      <p className="border-l-2 border-volt pl-4 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Draft — review before going live.</p>
      <h1 className="mt-6 text-6xl md:text-8xl">Terms and conditions</h1>
      <p className="mt-4 text-muted-foreground">Last updated {LAST_UPDATED}</p>

      <p className="mt-8 text-lg leading-relaxed">
        These terms apply when you book a place at, or take part in, a run organised by Chal Dod (ચલ દોડ), a community run club based in Vadodara,
        Gujarat (&ldquo;Chal Dod&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;). By completing a booking you accept them on behalf of yourself and everyone
        in your booking.
      </p>

      <Section title="Bookings">
        <ul>
          <li>A booking is confirmed only when payment succeeds and you see a confirmation page or receive a confirmation email with a QR code.</li>
          <li>Seats are held for 15 minutes while you pay. If payment is not completed in that time, the seats are released.</li>
          <li>Prices, fees and taxes are shown before you pay. The amount charged is the amount shown at checkout.</li>
          <li>The person making the booking confirms that the details entered for every attendee are accurate and that they have each attendee&apos;s permission to share them.</li>
          <li>One QR code admits everyone in the booking. Keep it private: whoever presents it first is checked in.</li>
          <li>Places are personal. Transfers to another runner are possible only as described in our <Link href="/refunds">refund and cancellation policy</Link>.</li>
        </ul>
      </Section>

      <Section title="Fitness and assumption of risk">
        <p>Running is a physical activity with inherent risks, including falls, injury, dehydration, heat illness and, rarely, serious medical events.</p>
        <ul>
          <li>By taking part you confirm that you are medically fit to run or walk the distance you booked, and that you have consulted a doctor if you have a heart condition, are pregnant, or have any other condition that could be affected by exercise.</li>
          <li>You take part voluntarily and at your own risk. Run at a pace that is safe for you, stop if you feel unwell, and tell a volunteer.</li>
          <li>We arrange basic first aid and hydration where stated on the event page, but we are not a medical provider.</li>
          <li>To the extent permitted by Indian law, Chal Dod, its organisers, volunteers and partners are not liable for injury, illness, loss or damage arising from your participation, except where caused by our gross negligence or wilful misconduct.</li>
          <li>You are responsible for your personal belongings. We are not liable for lost or stolen items.</li>
        </ul>
      </Section>

      <Section title="Age limits">
        <ul>
          <li>Attendees under 18 may take part only with the consent of a parent or guardian, who must make the booking and is responsible for them on the day.</li>
          <li>Some events have additional age limits or ID checks, which are stated on the event page. Carry a valid photo ID when asked.</li>
        </ul>
      </Section>

      <Section title="Conduct on run day">
        <ul>
          <li>Arrive on time, follow the marked route and the instructions of marshals, volunteers and the police.</li>
          <li>Respect other runners, residents, traffic and the venue. Harassment, abusive behaviour or being under the influence of alcohol or drugs is not tolerated.</li>
          <li>We may refuse entry or remove anyone who puts themselves or others at risk, without a refund.</li>
          <li>Headphones at low volume only, with one ear free. No bicycles, skates or pets on the route unless the event page says otherwise.</li>
        </ul>
      </Section>

      <Section title="Photos and videos">
        <p>
          We and our partners photograph and film our runs and share the results on Instagram (@chal.dod), on this website and in other promotional material.
          By attending you agree that you may appear in these. If you would rather not, tell a volunteer on the day, or email{" "}
          <a href={`mailto:${supportEmail}`}>{supportEmail}</a> with a link to the photo and we will remove it from our channels.
        </p>
      </Section>

      <Section title="Changes and cancellations">
        <p>
          We may change the route, start time or venue for safety, weather, permissions or other reasons beyond our control, and will tell you by email
          or on Instagram as early as possible. If we cancel an event, you receive a full refund. Details are in our{" "}
          <Link href="/refunds">refund and cancellation policy</Link>.
        </p>
      </Section>

      <Section title="Payments">
        <p>
          Payments are processed by Razorpay. We never see or store your card, UPI or bank details. Your use of the payment gateway is also subject to
          Razorpay&apos;s terms.
        </p>
      </Section>

      <Section title="Your data">
        <p>
          How we collect and use your information is explained in our <Link href="/privacy">privacy policy</Link>.
        </p>
      </Section>

      <Section title="Governing law">
        <p>
          These terms are governed by the laws of India. Courts at Vadodara, Gujarat have exclusive jurisdiction over any dispute. We may update these
          terms; the version published here at the time of your booking applies to that booking.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          Questions about these terms: <a href={`mailto:${supportEmail}`}>{supportEmail}</a>, or see our <Link href="/contact">contact page</Link>.
        </p>
      </Section>
    </Container>
  );
}
