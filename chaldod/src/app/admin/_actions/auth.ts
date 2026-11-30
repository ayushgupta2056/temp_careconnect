"use server";

import bcrypt from "bcryptjs";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, schema as s } from "@/lib/db";
import { setSession } from "@/lib/auth/session";
import { limitByIp } from "@/lib/rate-limit";
import { audit } from "@/lib/services/audit";

export type LoginState = { error?: string; email?: string };

const loginInput = z.object({
  email: z.string().trim().toLowerCase().max(200).pipe(z.email()),
  password: z.string().min(1).max(200),
  next: z.string().max(500).optional(),
});

// Compared against when the email doesn't exist, so response time doesn't reveal which emails are admins.
let dummyHash: string | null = null;
const getDummyHash = () => (dummyHash ??= bcrypt.hashSync("not-a-real-password", 10));

function safeNext(next: string | undefined): string {
  if (!next) return "/admin";
  if (!/^\/admin(?:[/?#]|$)/.test(next) || next.startsWith("//") || next.includes("\\")) return "/admin";
  if (next.startsWith("/admin/login") || next.startsWith("/admin/logout")) return "/admin";
  return next;
}

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "");
  const rl = await limitByIp("admin-login", 8, 10 * 60_000);
  if (!rl.ok) return { error: `Too many attempts. Try again in ${Math.ceil(rl.retryAfterS / 60)} min.`, email };

  const parsed = loginInput.safeParse({
    email,
    password: formData.get("password"),
    next: formData.get("next") || undefined,
  });
  const generic = { error: "Email or password is incorrect.", email };
  if (!parsed.success) return generic;

  const db = await getDb();
  const [p] = await db
    .select()
    .from(s.profiles)
    .where(and(eq(s.profiles.email, parsed.data.email), eq(s.profiles.role, "admin"), eq(s.profiles.active, true)));
  const ok = await bcrypt.compare(parsed.data.password, p?.passwordHash ?? getDummyHash());
  if (!p || !ok) return generic;

  await setSession({ sub: p.id, role: "admin", name: p.name });
  await audit(db, { entity: "profile", entityId: p.id, action: "admin_login", actor: `admin:${p.name}` });
  redirect(safeNext(parsed.data.next));
}
