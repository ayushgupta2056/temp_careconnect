"use server";

import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { getDb, schema as s } from "@/lib/db";
import { audit } from "@/lib/services/audit";
import type { ActionResult } from "../_lib/types";
import { actorOf, dbErrorMessage, zodFieldErrors } from "../_lib/server";

const uuid = z.uuid();

/** 16 chars from an unambiguous alphabet (~94 bits). Shown to the admin exactly once. */
function tempPassword() {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(32);
  let out = "";
  for (let i = 0; out.length < 16 && i < bytes.length; i++) if (bytes[i] < 216) out += alphabet[bytes[i] % 54];
  while (out.length < 16) out += alphabet[randomBytes(1)[0] % 54];
  return `${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8, 12)}-${out.slice(12, 16)}`;
}

const createInput = z.object({
  name: z.string().trim().min(2, "Enter their name").max(80),
  email: z.string().trim().toLowerCase().max(200).pipe(z.email("Enter a valid email")),
  eventIds: z.array(uuid).max(200),
});

async function volunteer(id: string) {
  const db = await getDb();
  const [p] = await db.select().from(s.profiles).where(and(eq(s.profiles.id, id), eq(s.profiles.role, "volunteer")));
  return p ?? null;
}

export async function createVolunteer(raw: z.input<typeof createInput>): Promise<ActionResult<{ password: string; email: string }>> {
  const session = await requireRole("admin");
  const p = createInput.safeParse(raw);
  if (!p.success) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: zodFieldErrors(p.error) };
  const db = await getDb();
  const [exists] = await db.select({ id: s.profiles.id }).from(s.profiles).where(eq(s.profiles.email, p.data.email));
  if (exists) return { ok: false, error: "That email already has an account.", fieldErrors: { email: "Already in use" } };
  const password = tempPassword();
  try {
    await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(s.profiles)
        .values({ name: p.data.name, email: p.data.email, role: "volunteer", passwordHash: await bcrypt.hash(password, 10) })
        .returning({ id: s.profiles.id });
      const evIds = p.data.eventIds.length ? (await tx.select({ id: s.events.id }).from(s.events).where(inArray(s.events.id, p.data.eventIds))).map((e) => e.id) : [];
      if (evIds.length) await tx.insert(s.volunteerAssignments).values(evIds.map((eventId) => ({ eventId, profileId: row.id }))).onConflictDoNothing();
      await audit(tx, { entity: "profile", entityId: row.id, action: "volunteer_created", actor: actorOf(session), meta: { email: p.data.email, events: evIds.length } });
    });
  } catch (e) {
    console.error("[admin] createVolunteer", e);
    return { ok: false, error: dbErrorMessage(e) };
  }
  revalidatePath("/admin/volunteers");
  return { ok: true, message: `${p.data.name} can now sign in at /scan/login`, data: { password, email: p.data.email } };
}

export async function setVolunteerActive(id: string, active: boolean): Promise<ActionResult> {
  const session = await requireRole("admin");
  if (!uuid.safeParse(id).success || typeof active !== "boolean") return { ok: false, error: "Invalid request." };
  const v = await volunteer(id);
  if (!v) return { ok: false, error: "Volunteer not found." };
  const db = await getDb();
  await db.update(s.profiles).set({ active }).where(eq(s.profiles.id, id));
  await audit(db, { entity: "profile", entityId: id, action: active ? "reactivated" : "deactivated", actor: actorOf(session) });
  revalidatePath("/admin/volunteers");
  return { ok: true, message: active ? `${v.name} reactivated` : `${v.name} deactivated. Their sessions stop working immediately.` };
}

export async function resetVolunteerPassword(id: string): Promise<ActionResult<{ password: string; email: string }>> {
  const session = await requireRole("admin");
  if (!uuid.safeParse(id).success) return { ok: false, error: "Invalid request." };
  const v = await volunteer(id);
  if (!v) return { ok: false, error: "Volunteer not found." };
  const password = tempPassword();
  const db = await getDb();
  await db.update(s.profiles).set({ passwordHash: await bcrypt.hash(password, 10) }).where(eq(s.profiles.id, id));
  await audit(db, { entity: "profile", entityId: id, action: "password_reset", actor: actorOf(session) });
  return { ok: true, message: "New temporary password generated", data: { password, email: v.email } };
}

export async function setVolunteerEvents(id: string, eventIds: string[]): Promise<ActionResult> {
  const session = await requireRole("admin");
  const p = z.object({ id: uuid, eventIds: z.array(uuid).max(200) }).safeParse({ id, eventIds });
  if (!p.success) return { ok: false, error: "Invalid selection." };
  const v = await volunteer(id);
  if (!v) return { ok: false, error: "Volunteer not found." };
  const db = await getDb();
  const ids = [...new Set(p.data.eventIds)];
  const valid = ids.length ? (await db.select({ id: s.events.id }).from(s.events).where(inArray(s.events.id, ids))).map((e) => e.id) : [];
  await db.transaction(async (tx) => {
    await tx.delete(s.volunteerAssignments).where(eq(s.volunteerAssignments.profileId, id));
    if (valid.length) await tx.insert(s.volunteerAssignments).values(valid.map((eventId) => ({ eventId, profileId: id }))).onConflictDoNothing();
    await audit(tx, { entity: "profile", entityId: id, action: "events_assigned", actor: actorOf(session), meta: { count: valid.length } });
  });
  revalidatePath("/admin/volunteers");
  return { ok: true, message: `${v.name} assigned to ${valid.length} event${valid.length === 1 ? "" : "s"}` };
}
