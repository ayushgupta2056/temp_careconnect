import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { BookingFlow, type RetryBooking } from "@/components/booking/booking-flow";
import { Container } from "@/components/ui/misc";
import { getDb, schema as s } from "@/lib/db";
import { getFormFields, getPublicEventBySlug } from "@/lib/services/events";

export const dynamic = "force-dynamic";

export async function generateMetadata(props: PageProps<"/events/[slug]/book">): Promise<Metadata> {
  const { slug } = await props.params;
  const e = await getPublicEventBySlug(slug);
  return { title: e ? `Book ${e.title}` : "Book", robots: { index: false } };
}

export default async function BookPage(props: PageProps<"/events/[slug]/book">) {
  const { slug } = await props.params;
  const sp = await props.searchParams;
  const e = await getPublicEventBySlug(slug);
  if (!e) notFound();

  let retry: RetryBooking | null = null;
  const retryId = typeof sp.retry === "string" && z.uuid().safeParse(sp.retry).success ? sp.retry : null;
  if (retryId) {
    const db = await getDb();
    const [b] = await db.select().from(s.bookings).where(and(eq(s.bookings.id, retryId), eq(s.bookings.eventId, e.id)));
    if (b) {
      const canRetry = (b.status === "pending" || b.status === "failed") && !b.holdReleased && b.holdExpiresAt > new Date();
      retry = {
        bookingId: b.id,
        code: b.code,
        status: b.status,
        canRetry,
        holdExpiresAt: b.holdExpiresAt.toISOString(),
        pricing: b.pricing,
        leadName: b.contactName,
        reason: sp.failed === "1" ? "failed" : sp.cancelled === "1" ? "cancelled" : null,
      };
    }
  }

  if (!e.bookable && !retry) redirect(`/events/${e.slug}`);
  const fields = await getFormFields(e.id, e.formVersion);

  return (
    <Container className="max-w-3xl py-8 md:py-12">
      <BookingFlow
        event={{
          id: e.id,
          slug: e.slug,
          title: e.title,
          startsAt: e.startsAt.toISOString(),
          venueName: e.venueName,
          maxPerBooking: e.maxPerBooking,
          remaining: e.remaining,
          categories: e.categories.map((c) => ({ id: c.id, name: c.name, pricePaise: c.pricePaise, remaining: c.remaining, description: c.description })),
        }}
        fields={fields}
        showSpots={e.showSpots}
        retry={retry}
      />
    </Container>
  );
}
