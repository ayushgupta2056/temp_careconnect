import type { Metadata } from "next";
import { Mail, QrCode, Ticket } from "lucide-react";
import { Container, Sticker } from "@/components/ui/misc";
import { env } from "@/lib/env";
import { getSettings } from "@/lib/services/settings";
import { LookupForm } from "./lookup-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My booking",
  description: "Find your Chal Dod ticket and check-in QR with your email and booking ID.",
  robots: { index: false, follow: true },
};

export default async function MyBookingPage() {
  const supportEmail = (await getSettings().catch(() => null))?.supportEmail || env.supportEmail;
  return (
    <Container className="max-w-5xl py-10 sm:py-16">
      <div className="grid items-start gap-10 md:grid-cols-[1fr_1.1fr] md:gap-14">
        <div>
          <Sticker tone="paper">
            <Ticket className="size-4" aria-hidden /> Lost your ticket?
          </Sticker>
          <h1 className="mt-4 text-[clamp(3.75rem,16vw,6.5rem)] leading-[0.85]">My booking</h1>
          <p className="mt-4 max-w-md text-lg">Pop in the email you booked with and your booking ID to open your ticket and check-in QR.</p>
          <ul className="mt-6 space-y-3">
            <li className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-ink text-paper"><QrCode className="size-5" aria-hidden /></span>
              <span className="pt-1.5">One QR checks in your whole group at the venue.</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-ink text-paper"><Mail className="size-5" aria-hidden /></span>
              <span className="pt-1.5">
                Can&apos;t find your booking ID? Search your inbox for &ldquo;Chal Dod&rdquo;, or email{" "}
                <a className="font-bold underline decoration-2 underline-offset-2" href={`mailto:${supportEmail}`}>{supportEmail}</a>.
              </span>
            </li>
          </ul>
        </div>
        <div className="brutal bg-card p-5 sm:p-8">
          <LookupForm />
        </div>
      </div>
    </Container>
  );
}
