import type { Metadata } from "next";
import { desc, eq, sql } from "drizzle-orm";
import { requirePageRole } from "@/lib/auth/session";
import { getDb, schema as s } from "@/lib/db";
import { env } from "@/lib/env";
import { PageHeader } from "../../_components/page-header";
import { OutboxList } from "../../_components/outbox-list";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Email outbox" };

const STATUSES = ["queued", "sent", "captured", "failed"] as const;

export default async function OutboxPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requirePageRole("admin");
  const sp = await searchParams;
  const status = STATUSES.includes(sp.status as (typeof STATUSES)[number]) ? sp.status! : "";
  const db = await getDb();
  const [rows, counts] = await Promise.all([
    db
      .select({
        id: s.emailOutbox.id,
        to: s.emailOutbox.to,
        subject: s.emailOutbox.subject,
        kind: s.emailOutbox.kind,
        status: s.emailOutbox.status,
        attempts: s.emailOutbox.attempts,
        lastError: s.emailOutbox.lastError,
        createdAt: s.emailOutbox.createdAt,
        sentAt: s.emailOutbox.sentAt,
        nextAttemptAt: s.emailOutbox.nextAttemptAt,
        bookingCode: s.bookings.code,
      })
      .from(s.emailOutbox)
      .leftJoin(s.bookings, eq(s.bookings.id, s.emailOutbox.bookingId))
      .where(status ? eq(s.emailOutbox.status, status) : undefined)
      .orderBy(desc(s.emailOutbox.createdAt))
      .limit(200),
    db.select({ status: s.emailOutbox.status, n: sql<number>`count(*)::int` }).from(s.emailOutbox).groupBy(s.emailOutbox.status),
  ]);
  return (
    <>
      <PageHeader title="Email outbox" kicker={env.emailProvider === "resend" ? "Delivering via Resend" : "Outbox mode: emails are stored here, not delivered"} />
      <OutboxList
        status={status}
        counts={Object.fromEntries(counts.map((c) => [c.status, c.n]))}
        rows={rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString(), sentAt: r.sentAt?.toISOString() ?? null, nextAttemptAt: r.nextAttemptAt.toISOString() }))}
      />
    </>
  );
}
