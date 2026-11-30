"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { contentSchema, type SiteContent } from "@/lib/content";
import { saveContent } from "@/lib/services/settings";
import { audit } from "@/lib/services/audit";
import { getDb } from "@/lib/db";
import { isOwnUploadUrl } from "@/lib/storage";
import type { ActionResult } from "../_lib/types";
import { actorOf, zodFieldErrors } from "../_lib/server";

export async function saveContentAction(raw: SiteContent): Promise<ActionResult> {
  const session = await requireRole("admin");
  const parsed = contentSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Some fields are too long or missing. Check the highlighted ones.", fieldErrors: zodFieldErrors(parsed.error) };
  const v = parsed.data;
  const img = v.hero.imageUrl?.trim() || null;
  if (img && !isOwnUploadUrl(img) && !/^https:\/\/\S+$/.test(img)) return { ok: false, error: "Hero image must be an upload or an https:// URL.", fieldErrors: { "hero.imageUrl": "Invalid image URL" } };
  await saveContent({ ...v, hero: { ...v.hero, imageUrl: img } });
  await audit(await getDb(), { entity: "content", entityId: "landing", action: "updated", actor: actorOf(session), meta: { isDemo: v.isDemo } });
  revalidatePath("/", "layout");
  return { ok: true, message: v.isDemo ? "Content saved (still marked as demo)" : "Content saved and live" };
}
