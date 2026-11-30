"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { getDb, schema as s } from "@/lib/db";
import { audit } from "@/lib/services/audit";
import type { ActionResult } from "../_lib/types";
import { actorOf } from "../_lib/server";

const uuid = z.uuid();

export async function getOutboxEmail(id: string): Promise<ActionResult<{ html: string; text: string; subject: string; to: string }>> {
  await requireRole("admin");
  if (!uuid.safeParse(id).success) return { ok: false, error: "Unknown email." };
  const db = await getDb();
  const [row] = await db.select({ html: s.emailOutbox.html, text: s.emailOutbox.text, subject: s.emailOutbox.subject, to: s.emailOutbox.to }).from(s.emailOutbox).where(eq(s.emailOutbox.id, id));
  if (!row) return { ok: false, error: "Email not found." };
  return { ok: true, data: row };
}

export async function retryOutboxEmail(id: string): Promise<ActionResult> {
  const session = await requireRole("admin");
  if (!uuid.safeParse(id).success) return { ok: false, error: "Unknown email." };
  const db = await getDb();
  const [row] = await db.select().from(s.emailOutbox).where(eq(s.emailOutbox.id, id));
  if (!row) return { ok: false, error: "Email not found." };
  if (row.status !== "failed" && row.status !== "queued") return { ok: false, error: `This email is already ${row.status}.` };
  // Manual retry: requeue now and give it a fresh set of attempts.
  await db.update(s.emailOutbox).set({ status: "queued", nextAttemptAt: new Date(), attempts: 0 }).where(eq(s.emailOutbox.id, id));
  await audit(db, { entity: "email", entityId: id, action: "manual_retry", actor: actorOf(session), meta: { previousAttempts: row.attempts, lastError: row.lastError } });
  let result = "queued";
  try {
    const mod = (await import("@/lib/email/outbox")) as { deliver?: (id: string) => Promise<{ status: string; error?: string }>; processOutbox?: (limit?: number) => Promise<unknown> };
    if (mod.deliver) result = (await mod.deliver(id)).status;
    else if (mod.processOutbox) await mod.processOutbox(20);
  } catch (e) {
    console.error("[admin] outbox retry: processing failed (row stays queued for the cron)", e);
  }
  revalidatePath("/admin/outbox");
  if (result === "failed") return { ok: false, error: "Retried, but sending failed again. See the last error." };
  return { ok: true, message: result === "sent" ? "Email sent" : result === "captured" ? "Email processed (outbox mode: stored, not delivered)" : "Queued for retry" };
}
