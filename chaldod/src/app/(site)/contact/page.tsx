import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/ui/misc";
import { getContent, getSettings } from "@/lib/services/settings";

export const metadata: Metadata = { title: "Contact", alternates: { canonical: "/contact" } };
export const dynamic = "force-dynamic";

const LAST_UPDATED = "30 November 2026";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-t border-border py-5 sm:grid-cols-[11rem_1fr] sm:gap-6">
      <dt className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-lg [&_a]:underline [&_a]:underline-offset-4">{children}</dd>
    </div>
  );
}

const tel = (p: string) => `tel:${p.replace(/[^\d+]/g, "")}`;

export default async function ContactPage() {
  const [content, settings] = await Promise.all([getContent(), getSettings()]);
  const { email, phone, city } = content.contact;
  const support = settings.supportEmail;
  const supportPhone = settings.supportPhone || phone;

  return (
    <Container className="max-w-3xl py-14">
      <p className="border-l-2 border-volt pl-4 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Draft — review before going live.</p>
      <h1 className="mt-6 text-6xl md:text-8xl">Contact</h1>
      <p className="mt-4 text-muted-foreground">Last updated {LAST_UPDATED}</p>

      <p className="mt-8 text-lg leading-relaxed">
        Questions about a run, your booking or a refund? Write to us and include your booking ID (CHD-XXXXXX) if you have one. We usually reply within
        one to two working days.
      </p>

      <dl className="mt-10 border-b border-border">
        <Row label="Bookings and refunds">
          <a href={`mailto:${support}`}>{support}</a>
        </Row>
        {email && email !== support && (
          <Row label="General">
            <a href={`mailto:${email}`}>{email}</a>
          </Row>
        )}
        {supportPhone && (
          <Row label="Phone">
            <a href={tel(supportPhone)}>{supportPhone}</a>
          </Row>
        )}
        <Row label="Instagram">
          <a href={content.instagram.url} target="_blank" rel="noopener noreferrer">
            {content.instagram.handle}
          </a>
          <span className="mt-1 block text-base text-muted-foreground">Run announcements, routes and photos. DMs are open.</span>
        </Row>
        {city && <Row label="Based in">{/india/i.test(city) ? city : `${city}, India`}</Row>}
        <Row label="Grievance officer">
          <a href={`mailto:${support}`}>{support}</a>
          <span className="mt-1 block text-base text-muted-foreground">For privacy requests and complaints under the DPDP Act, 2023.</span>
        </Row>
      </dl>

      <section className="mt-12">
        <h2 className="text-4xl md:text-5xl">Before you write</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-lg leading-relaxed">
          <li>
            Lost your ticket? Open <Link className="underline underline-offset-4" href="/my-booking">Find my booking</Link> with your email and booking ID.
          </li>
          <li>
            Cancellations, transfers and refund timelines are in our <Link className="underline underline-offset-4" href="/refunds">refund policy</Link>.
          </li>
          <li>
            Read our <Link className="underline underline-offset-4" href="/terms">terms</Link> and{" "}
            <Link className="underline underline-offset-4" href="/privacy">privacy policy</Link>.
          </li>
        </ul>
      </section>
    </Container>
  );
}
