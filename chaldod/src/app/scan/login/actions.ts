"use server";

import bcrypt from "bcryptjs";
import { and, eq, inArray } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, schema as s } from "@/lib/db";
import { setSession } from "@/lib/auth/session";
import { limitByIp } from "@/lib/rate-limit";
import { audit } from "@/lib/services/audit";
import { listPinEvents } from "@/lib/scan";

export type ScanLoginState = { error?: string; email?: string; eventId?: string; name?: string };

let dummyHash: string | null = null;
const getDummyHash = () => (dummyHash ??= bcrypt.hashSync("not-a-real-password", 10));

const emailInput = z.object({
  email: z.string().trim().toLowerCase().max(200).pipe(z.email()),
  password: z.string().min(1).max(200),
});

export async function emailLoginAction(_prev: ScanLoginState, form: FormData): Promise<ScanLoginState> {
  const email = String(form.get("email") ?? "");
  const rl = await limitByIp("scan-login", 10, 10 * 60_000);
  if (!rl.ok) return { error: `Too many attempts. Try again in ${Math.max(1, Math.ceil(rl.retryAfterS / 60))} min.`, email };
  const generic = { error: "Email or password is incorrect.", email };
  const parsed = emailInput.safeParse({ email, password: form.get("password") });
  if (!parsed.success) return generic;

  const db = await getDb();
  const [p] = await db
    .select()
    .from(s.profiles)
    .where(and(eq(s.profiles.email, parsed.data.email), inArray(s.profiles.role, ["volunteer", "admin"]), eq(s.profiles.active, true)));
  const ok = await bcrypt.compare(parsed.data.password, p?.passwordHash ?? getDummyHash());
  if (!p || !ok) return generic;

  await setSession({ sub: p.id, role: p.role, name: p.name });
  await audit(db, { entity: "profile", entityId: p.id, action: "scan_login", actor: `${p.role}:${p.name}` });
  redirect("/scan");
}

const pinInput = z.object({
  eventId: z.uuid(),
  pin: z.string().trim().regex(/^\d{4,8}$/),
  name: z.string().trim().max(40),
});

export async function pinLoginAction(_prev: ScanLoginState, form: FormData): Promise<ScanLoginState> {
  const raw = { eventId: String(form.get("eventId") ?? ""), pin: String(form.get("pin") ?? ""), name: String(form.get("name") ?? "") };
  const keep = { eventId: raw.eventId, name: raw.name };
  const rl = await limitByIp("scan-login", 10, 10 * 60_000);
  if (!rl.ok) return { error: `Too many attempts. Try again in ${Math.max(1, Math.ceil(rl.retryAfterS / 60))} min.`, ...keep };
  const generic = { error: "That PIN didn't work for this event.", ...keep };
  const parsed = pinInput.safeParse(raw);
  if (!parsed.success) return generic;

  const events = await listPinEvents();
  const ev = events.find((e) => e.id === parsed.data.eventId);
  if (!ev) {
    await bcrypt.compare(parsed.data.pin, getDummyHash());
    return generic;
  }
  const db = await getDb();

  // 1) Personal (named) PINs: the PIN itself identifies the volunteer.
  const named = await db
    .select()
    .from(s.scannerPins)
    .where(and(eq(s.scannerPins.eventId, ev.id), eq(s.scannerPins.active, true)));
  for (const np of named) {
    if (await bcrypt.compare(parsed.data.pin, np.pinHash)) {
      await setSession({ sub: `pin:${ev.id}:${np.id}`, role: "volunteer", name: np.name, eventId: ev.id });
      await audit(db, { entity: "event", entityId: ev.id, action: "scan_pin_login", actor: `pin:${np.name}` });
      redirect("/scan");
    }
  }

  // 2) Legacy shared event PIN: needs a typed name for attribution.
  const ok = await bcrypt.compare(parsed.data.pin, ev.scannerPinHash ?? getDummyHash());
  if (!ev.scannerPinHash || !ok) return generic;
  if (!parsed.data.name) return { error: "This is a shared PIN: add your name so check-ins show who did them.", ...keep };
  await setSession({ sub: `pin:${ev.id}`, role: "volunteer", name: parsed.data.name, eventId: ev.id });
  await audit(db, { entity: "event", entityId: ev.id, action: "scan_pin_login", actor: `pin:${parsed.data.name}` });
  redirect("/scan");
}
