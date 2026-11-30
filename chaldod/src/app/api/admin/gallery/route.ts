import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AuthError, requireRole } from "@/lib/auth/session";
import { getDb, schema as s } from "@/lib/db";
import { audit } from "@/lib/services/audit";
import { deleteUpload, saveUpload, UploadError } from "@/lib/storage";
import { actorOf, sameOrigin } from "@/app/admin/_lib/server";

export const dynamic = "force-dynamic";

const meta = z.object({
  alt: z.string().trim().min(3, "Describe the photo for screen readers (alt text).").max(200),
  caption: z.string().trim().max(200),
  eventId: z.union([z.uuid(), z.literal("")]),
});

/** One image per request (keeps each request ≤ 8 MB). Validates magic bytes via saveUpload. */
export async function POST(req: Request) {
  let session;
  try {
    session = await requireRole("admin");
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: "Sign in again to upload." }, { status: e.status });
    throw e;
  }
  if (!sameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Upload one image (max 8 MB)." }, { status: 400 });
  }
  const file = form.get("file");
  const m = meta.safeParse({ alt: form.get("alt") ?? "", caption: form.get("caption") ?? "", eventId: form.get("eventId") ?? "" });
  if (!m.success) return NextResponse.json({ error: m.error.issues[0]?.message ?? "Invalid details" }, { status: 400 });
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 });

  const db = await getDb();
  if (m.data.eventId) {
    const [ev] = await db.select({ id: s.events.id }).from(s.events).where(eq(s.events.id, m.data.eventId));
    if (!ev) return NextResponse.json({ error: "That event no longer exists." }, { status: 400 });
  }
  let saved;
  try {
    saved = await saveUpload(file, "gallery");
  } catch (e) {
    if (e instanceof UploadError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[admin] gallery upload failed", e);
    return NextResponse.json({ error: "Upload failed. Try again." }, { status: 500 });
  }
  try {
    // New photos go first.
    const [{ min }] = await db.select({ min: sql<number>`coalesce(min(${s.galleryImages.sortOrder}), 1)::int` }).from(s.galleryImages);
    const [row] = await db
      .insert(s.galleryImages)
      .values({ url: saved.url, alt: m.data.alt, caption: m.data.caption, eventId: m.data.eventId || null, width: saved.width, height: saved.height, sortOrder: min - 1 })
      .returning();
    await audit(db, { entity: "gallery", entityId: row.id, action: "uploaded", actor: actorOf(session), meta: { url: saved.url } });
    revalidatePath("/admin/gallery");
    revalidatePath("/", "layout");
    return NextResponse.json({ id: row.id, url: row.url, width: row.width, height: row.height });
  } catch (e) {
    await deleteUpload(saved.url);
    console.error("[admin] gallery insert failed", e);
    return NextResponse.json({ error: "Couldn't save the photo. Try again." }, { status: 500 });
  }
}
