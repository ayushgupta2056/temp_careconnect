import "server-only";
import { and, eq, inArray, lt, lte, sql } from "drizzle-orm";
import { getDb, schema as s, type DB, type Tx } from "../db";
import { env } from "../env";

/**
 * Transactional email outbox.
 *
 * Every email is first written to `email_outbox`, then delivered. If delivery
 * fails, the row stays `failed` and `processOutbox()` (cron tick) retries it with
 * exponential backoff. Providers:
 *   outbox (default) → nothing leaves the server; the row is marked `captured`
 *                      and can be read in the admin panel.
 *   resend           → POST https://api.resend.com/emails
 */

export type OutboxAttachment = { filename: string; contentBase64: string; contentType: string; contentId?: string };

export type EnqueueInput = {
  bookingId?: string | null;
  kind: string;
  to: string;
  subject: string;
  html: string;
  text?: string;
  attachments?: OutboxAttachment[];
};

export type OutboxRow = typeof s.emailOutbox.$inferSelect;
export type DeliveryResult = { id: string; status: "sent" | "captured" | "failed" | "skipped"; error?: string };

export const MAX_ATTEMPTS = 6;
/** Delay before retry N (after the Nth failed attempt). */
const BACKOFF_MS = [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000, 6 * 60 * 60_000];
/** While a row is being delivered it is "leased" so a concurrent cron tick won't send it twice. */
const LEASE_MS = 2 * 60_000;
const RESEND_TIMEOUT_MS = 15_000;

/** Kinds that count as "the booking's confirmation email went out". */
const CONFIRMATION_KINDS = ["confirmation", "confirmation_resend"];

export function backoffMs(attempts: number): number {
  return BACKOFF_MS[Math.min(Math.max(attempts, 1), BACKOFF_MS.length) - 1];
}

/** Insert only (use inside a transaction); call `deliver(id)` after commit. */
export async function insertOutbox(db: DB | Tx, input: EnqueueInput): Promise<string> {
  const [row] = await db
    .insert(s.emailOutbox)
    .values({
      bookingId: input.bookingId ?? null,
      kind: input.kind,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text ?? "",
      attachments: input.attachments ?? [],
      status: "queued",
      provider: env.emailProvider,
    })
    .returning({ id: s.emailOutbox.id });
  return row.id;
}

/** Queue an email and try to send it right away. Never throws for provider errors. */
export async function enqueueEmail(input: EnqueueInput): Promise<DeliveryResult> {
  const db = await getDb();
  const id = await insertOutbox(db, input);
  return deliver(id);
}

/** Send due rows (queued, or failed with attempts left). Returns per-status counts. */
export async function processOutbox(limit = 20) {
  const db = await getDb();
  const due = await db
    .select({ id: s.emailOutbox.id })
    .from(s.emailOutbox)
    .where(
      and(
        inArray(s.emailOutbox.status, ["queued", "failed"]),
        lt(s.emailOutbox.attempts, MAX_ATTEMPTS),
        lte(s.emailOutbox.nextAttemptAt, new Date()),
      ),
    )
    .orderBy(s.emailOutbox.nextAttemptAt)
    .limit(Math.max(1, Math.min(limit, 100)));
  const counts = { picked: due.length, sent: 0, captured: 0, failed: 0, skipped: 0 };
  for (const { id } of due) {
    const r = await deliver(id);
    counts[r.status]++;
  }
  return counts;
}

/**
 * Deliver one row now. Atomically claims it first (status queued/failed, attempts
 * left, due), so two callers can never send the same row concurrently.
 */
export async function deliver(id: string): Promise<DeliveryResult> {
  const db = await getDb();
  let row: OutboxRow | undefined;
  try {
    [row] = await db
      .update(s.emailOutbox)
      .set({ nextAttemptAt: new Date(Date.now() + LEASE_MS) })
      .where(
        and(
          eq(s.emailOutbox.id, id),
          inArray(s.emailOutbox.status, ["queued", "failed"]),
          lt(s.emailOutbox.attempts, MAX_ATTEMPTS),
          lte(s.emailOutbox.nextAttemptAt, new Date()),
        ),
      )
      .returning();
  } catch (e) {
    console.error("[email] could not claim outbox row", id, e);
    return { id, status: "skipped", error: "claim_failed" };
  }
  if (!row) return { id, status: "skipped" };

  const provider = env.emailProvider;
  try {
    let providerMessageId: string | null = null;
    let status: "sent" | "captured";
    if (provider === "resend") {
      providerMessageId = await sendViaResend(row);
      status = "sent";
    } else {
      status = "captured";
    }
    const now = new Date();
    await db
      .update(s.emailOutbox)
      .set({ status, provider, providerMessageId, attempts: sql`${s.emailOutbox.attempts} + 1`, lastError: null, sentAt: now })
      .where(eq(s.emailOutbox.id, row.id));
    if (row.bookingId && CONFIRMATION_KINDS.includes(row.kind)) {
      await db.update(s.bookings).set({ emailSentAt: now }).where(eq(s.bookings.id, row.bookingId));
    }
    return { id: row.id, status };
  } catch (e) {
    const message = (e instanceof Error ? e.message : String(e)).slice(0, 1000);
    const attempts = row.attempts + 1;
    try {
      await db
        .update(s.emailOutbox)
        .set({
          status: "failed",
          provider,
          attempts,
          lastError: message,
          nextAttemptAt: new Date(Date.now() + backoffMs(attempts)),
        })
        .where(eq(s.emailOutbox.id, row.id));
    } catch (e2) {
      console.error("[email] could not record failure", row.id, e2);
    }
    console.error(`[email] delivery failed (attempt ${attempts}/${MAX_ATTEMPTS})`, row.id, message);
    return { id: row.id, status: "failed", error: message };
  }
}

async function sendViaResend(row: OutboxRow): Promise<string | null> {
  if (!env.resendApiKey) throw new Error("RESEND_API_KEY is not set");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.resendApiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.emailFrom,
      to: [row.to],
      subject: row.subject,
      html: row.html,
      text: row.text || undefined,
      attachments: row.attachments.length
        ? row.attachments.map((a) => ({
            filename: a.filename,
            content: a.contentBase64,
            content_type: a.contentType || undefined,
            content_id: a.contentId || undefined,
          }))
        : undefined,
    }),
    signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`resend ${res.status}: ${body.slice(0, 500)}`);
  try {
    const json = JSON.parse(body) as { id?: string };
    return json.id ?? null;
  } catch {
    return null;
  }
}
