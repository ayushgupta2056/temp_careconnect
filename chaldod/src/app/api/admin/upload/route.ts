import { NextResponse } from "next/server";
import { AuthError, requireRole } from "@/lib/auth/session";
import { saveUpload, UPLOAD_FOLDERS, UploadError, type UploadFolder } from "@/lib/storage";
import { sameOrigin } from "@/app/admin/_lib/server";

export const dynamic = "force-dynamic";

/** Generic admin image upload (event banners, event galleries, hero). Returns { url, width, height }. */
export async function POST(req: Request) {
  try {
    await requireRole("admin");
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
  const folder = String(form.get("folder") ?? "");
  const file = form.get("file");
  if (!UPLOAD_FOLDERS.includes(folder as UploadFolder)) return NextResponse.json({ error: "Unknown folder." }, { status: 400 });
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 });
  try {
    const saved = await saveUpload(file, folder as UploadFolder);
    return NextResponse.json({ url: saved.url, width: saved.width, height: saved.height });
  } catch (e) {
    if (e instanceof UploadError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[admin] upload failed", e);
    return NextResponse.json({ error: "Upload failed. Try again." }, { status: 500 });
  }
}
