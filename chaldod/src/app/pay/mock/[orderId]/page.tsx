import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/lib/db";
import { env } from "@/lib/env";
import { formatINR } from "@/lib/money";
import { ticketAccessToken } from "@/lib/qr-token";
import { MockCheckout } from "./mock-checkout";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Test payment", robots: { index: false } };

export default async function MockPayPage(props: PageProps<"/pay/mock/[orderId]">) {
  if (env.paymentProvider !== "mock") notFound();
  const { orderId } = await props.params;
  const { closed } = await props.searchParams;
  const db = await getDb();
  const [row] = await db
    .select({ pay: s.payments, b: s.bookings, title: s.events.title })
    .from(s.payments)
    .innerJoin(s.bookings, eq(s.bookings.id, s.payments.bookingId))
    .innerJoin(s.events, eq(s.events.id, s.bookings.eventId))
    .where(eq(s.payments.orderId, orderId));
  if (!row) notFound();
  return (
    <MockCheckout
      orderId={orderId}
      amount={formatINR(row.pay.amountPaise)}
      eventTitle={row.title}
      code={row.b.code}
      email={row.b.contactEmail}
      quantity={row.b.quantity}
      holdExpiresAt={row.b.holdExpiresAt.toISOString()}
      alreadyPaid={row.pay.status === "captured"}
      closed={closed === "1"}
      ticketHref={`/booking/${row.b.code}?t=${ticketAccessToken(row.b.code, env.ticketSecret)}`}
    />
  );
}
