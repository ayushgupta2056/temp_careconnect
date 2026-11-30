"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { audit } from "@/lib/services/audit";
import { saveSettings } from "@/lib/services/settings";
import { settingsSchema, type AppSettings } from "@/lib/settings";
import type { ActionResult } from "../_lib/types";
import { actorOf, zodFieldErrors } from "../_lib/server";

export async function saveSettingsAction(raw: AppSettings): Promise<ActionResult> {
  const session = await requireRole("admin");
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: zodFieldErrors(parsed.error) };
  await saveSettings(parsed.data);
  await audit(await getDb(), { entity: "settings", entityId: "1", action: "updated", actor: actorOf(session), meta: { convenienceFee: parsed.data.convenienceFee, gst: parsed.data.gst, gateway: parsed.data.gateway } });
  revalidatePath("/", "layout");
  return { ok: true, message: "Settings saved. New bookings use them right away." };
}
