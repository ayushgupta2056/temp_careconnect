import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/ui/misc";
import { getSettings } from "@/lib/services/settings";

export const metadata: Metadata = { title: "Privacy policy", alternates: { canonical: "/privacy" } };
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

export default async function PrivacyPage() {
  const { supportEmail } = await getSettings();
  const mail = <a href={`mailto:${supportEmail}`}>{supportEmail}</a>;
  return (
    <Container className="max-w-3xl py-14">
      <p className="border-l-2 border-volt pl-4 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Draft — review before going live.</p>
      <h1 className="mt-6 text-6xl md:text-8xl">Privacy policy</h1>
      <p className="mt-4 text-muted-foreground">Last updated {LAST_UPDATED}</p>

      <p className="mt-8 text-lg leading-relaxed">
        Chal Dod (ચલ દોડ), a community run club in Vadodara, Gujarat, is responsible for the personal data you give us when you book a run. We collect
        only what we need to run safe, well-organised events, and we follow the Digital Personal Data Protection Act, 2023 (DPDP Act).
      </p>

      <Section title="What we collect">
        <ul>
          <li><strong>Contact details</strong> of the person booking: email address and mobile number.</li>
          <li><strong>For each attendee</strong>: full name, age, run category and, optionally, Instagram handle. Some events ask extra questions (for example an emergency contact or T-shirt size), shown on the booking form.</li>
          <li><strong>Payment records</strong>: amount, status, payment method type and Razorpay order and payment IDs. Your card, UPI or bank details go directly to Razorpay; we never see or store them.</li>
          <li><strong>Check-in records</strong>: when each attendee was checked in and by which volunteer.</li>
          <li><strong>Technical data</strong>: your IP address is used briefly in memory to prevent abuse (rate limiting), and our hosting provider keeps standard server logs.</li>
        </ul>
      </Section>

      <Section title="Why we use it">
        <ul>
          <li>To confirm your booking and send your ticket, QR code and event updates by email.</li>
          <li>To check you in on the day and know how many people to expect.</li>
          <li>For safety: age, so we can apply age limits and have a guardian on record for minors, and any emergency contact you give us.</li>
          <li>Instagram handle: only to tag you in run photos. It is optional.</li>
          <li>To process refunds and keep the accounting and tax records Indian law requires.</li>
        </ul>
        <p>We do not use your data for advertising, and we <strong>never sell or rent it</strong> to anyone.</p>
      </Section>

      <Section title="Who we share it with">
        <ul>
          <li><strong>Razorpay</strong>, to process payments and refunds.</li>
          <li><strong>Our service providers</strong>, who store and process data only on our instructions: website hosting and database (Render, Supabase) and email delivery (Resend).</li>
          <li><strong>Event partners or venues</strong> only when an event page says so, and only what they need (usually a headcount).</li>
          <li><strong>Authorities</strong>, when required by law or to protect someone&apos;s safety in an emergency.</li>
        </ul>
        <p>Some providers may store data on servers outside India, with safeguards required by Indian law.</p>
      </Section>

      <Section title="How long we keep it">
        <ul>
          <li>Attendee details (age, Instagram handle, event-specific answers) are deleted or anonymised within 12 months after the event, unless you ask us to delete them sooner.</li>
          <li>Booking and payment records (booking ID, name, amounts, payment IDs) are kept for as long as Indian tax and accounting law requires, generally up to 8 years.</li>
          <li>Run photos may stay on our Instagram unless you ask us to remove them.</li>
        </ul>
      </Section>

      <Section title="Cookies and local storage">
        <ul>
          <li>We do not use advertising or analytics cookies.</li>
          <li>Staff and volunteers who sign in get one session cookie (<code>cd_session</code>) that keeps them signed in. Attendees booking a run do not get one.</li>
          <li>Your light or dark theme choice is saved in your browser&apos;s local storage (<code>cd-theme</code>), and an unfinished booking form is kept in session storage until you close the tab. Neither is sent to us.</li>
          <li>The Razorpay checkout may set its own cookies to process your payment securely. See Razorpay&apos;s privacy policy.</li>
        </ul>
      </Section>

      <Section title="Your rights">
        <p>Under the DPDP Act you can:</p>
        <ul>
          <li>ask for a summary of the personal data we hold about you and who we shared it with;</li>
          <li>ask us to correct, complete or update it;</li>
          <li>ask us to erase it, unless we must keep it by law (for example payment records);</li>
          <li>withdraw your consent at any time (this does not affect bookings already processed);</li>
          <li>nominate someone to exercise these rights if you are unable to;</li>
          <li>raise a grievance with us, and if you are not satisfied with our response, complain to the Data Protection Board of India.</li>
        </ul>
        <p>Email {mail} from the address you booked with and include your booking ID. We reply within 30 days.</p>
      </Section>

      <Section title="Children">
        <p>
          Bookings for anyone under 18 must be made by a parent or guardian, who gives consent on the child&apos;s behalf. We do not knowingly collect a
          child&apos;s data without that consent, and we do not track or target children.
        </p>
      </Section>

      <Section title="Security">
        <p>
          Data is sent over HTTPS, access is limited to the organisers who need it, staff accounts are password-protected, and tickets are signed so they
          cannot be forged. No system is perfectly secure; if a breach affects you, we will tell you and the Data Protection Board as the law requires.
        </p>
      </Section>

      <Section title="Grievance officer">
        <p>
          For privacy questions, requests or complaints, contact our grievance officer at {mail}. See also our <Link href="/contact">contact page</Link>.
          We may update this policy and will change the date above when we do.
        </p>
      </Section>
    </Container>
  );
}
