"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { getDb, schema as s } from "@/lib/db";
import { audit } from "@/lib/services/audit";
import { deleteUpload } from "@/lib/storage";
import type { ActionResult } from "../_lib/types";
import { actorOf, zodFieldErrors } from "../_lib/server";

const uuid = z.uuid();
const metaInput = z.object({
  alt: z.string().trim().min(3, "Alt text is required (min 3 characters)").max(200),
  caption: z.string().trim().max(200),
  eventId: z.union([uuid, z.literal("")]),
});

function refresh() {
  revalidatePath("/admin/gallery");
  revalidatePath("/", "layout");
}

export async function updateGalleryImage(id: string, raw: z.input<typeof metaInput>): Promise<ActionResult> {
  await requireRole("admin");
  if (!uuid.safeParse(id).success) return { ok: false, error: "Unknown photo." };
  const p = metaInput.safeParse(raw);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Invalid", fieldErrors: zodFieldErrors(p.error) };
  const db = await getDb();
  const [row] = await db
    .update(s.galleryImages)
    .set({ alt: p.data.alt, caption: p.data.caption, eventId: p.data.eventId || null })
    .where(eq(s.galleryImages.id, id))
    .returning({ id: s.galleryImages.id });
  if (!row) return { ok: false, error: "Photo not found." };
  refresh();
  return { ok: true, message: "Photo updated" };
}

export async function deleteGalleryImage(id: string): Promise<ActionResult> {
  const session = await requireRole("admin");
  if (!uuid.safeParse(id).success) return { ok: false, error: "Unknown photo." };
  const db = await getDb();
  const [row] = await db.delete(s.galleryImages).where(eq(s.galleryImages.id, id)).returning();
  if (!row) return { ok: false, error: "Photo not found." };
  await deleteUpload(row.url);
  await audit(db, { entity: "gallery", entityId: id, action: "deleted", actor: actorOf(session), meta: { url: row.url } });
  refresh();
  return { ok: true, message: "Photo deleted" };
}

export async function reorderGallery(ids: string[]): Promise<ActionResult> {
  await requireRole("admin");
  const p = z.array(uuid).max(1000).safeParse(ids);
  if (!p.success) return { ok: false, error: "Invalid order." };
  const db = await getDb();
  await db.transaction(async (tx) => {
    for (const [i, id] of p.data.entries()) await tx.update(s.galleryImages).set({ sortOrder: i }).where(eq(s.galleryImages.id, id));
  });
  refresh();
  return { ok: true, message: "Order saved" };
}
