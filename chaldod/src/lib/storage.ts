import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "./env";

/**
 * Upload storage adapter.
 *   STORAGE_PROVIDER=local (default) → files in UPLOAD_DIR, served by /api/media/<folder>/<file>
 *   STORAGE_PROVIDER=supabase        → Supabase Storage bucket (public), served from the Supabase CDN
 *
 * Only raster images are accepted. The type is decided by MAGIC BYTES, never by
 * the file name or the browser-supplied MIME type.
 */

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const UPLOAD_FOLDERS = ["events", "gallery", "content"] as const;
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];

export type ImageKind = "jpg" | "png" | "webp" | "avif";
export const IMAGE_CONTENT_TYPES: Record<ImageKind, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
};

export class UploadError extends Error {}

export type SavedUpload = { url: string; contentType: string; width: number | null; height: number | null; bytes: number };

/* ─────────────── sniffing ─────────────── */

function ascii(b: Uint8Array, start: number, len: number) {
  return String.fromCharCode(...b.subarray(start, start + len));
}

export function sniffImage(b: Uint8Array): ImageKind | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b[0] === 0x89 && ascii(b, 1, 3) === "PNG" && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "png";
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return "webp";
  if (ascii(b, 4, 4) === "ftyp") {
    const boxSize = Math.min(((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0, b.length, 256);
    const brands = [ascii(b, 8, 4)];
    for (let i = 16; i + 4 <= boxSize; i += 4) brands.push(ascii(b, i, 4));
    if (brands.some((x) => x === "avif" || x === "avis")) return "avif";
  }
  return null;
}

/** Best-effort pixel size from the file header. Returns nulls when unsure. */
export function imageSize(b: Uint8Array, kind: ImageKind): { width: number | null; height: number | null } {
  const none = { width: null, height: null };
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  try {
    if (kind === "png") {
      if (ascii(b, 12, 4) !== "IHDR") return none;
      return { width: dv.getUint32(16), height: dv.getUint32(20) };
    }
    if (kind === "jpg") {
      let i = 2;
      while (i + 9 < b.length) {
        if (b[i] !== 0xff) { i++; continue; }
        const marker = b[i + 1];
        if (marker === 0xff) { i++; continue; }
        if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
        const len = dv.getUint16(i + 2);
        const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
        if (isSof) return { height: dv.getUint16(i + 5), width: dv.getUint16(i + 7) };
        i += 2 + len;
      }
      return none;
    }
    if (kind === "webp") {
      const chunk = ascii(b, 12, 4);
      if (chunk === "VP8X") {
        const w = 1 + (b[24] | (b[25] << 8) | (b[26] << 16));
        const h = 1 + (b[27] | (b[28] << 8) | (b[29] << 16));
        return { width: w, height: h };
      }
      if (chunk === "VP8 ") return { width: dv.getUint16(26, true) & 0x3fff, height: dv.getUint16(28, true) & 0x3fff };
      if (chunk === "VP8L") {
        const bits = dv.getUint32(21, true);
        return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
      }
      return none;
    }
    if (kind === "avif") {
      const limit = Math.min(b.length - 20, 64 * 1024);
      for (let i = 0; i < limit; i++) {
        if (b[i] === 0x69 && ascii(b, i, 4) === "ispe") return { width: dv.getUint32(i + 8), height: dv.getUint32(i + 12) };
      }
      return none;
    }
  } catch {
    return none;
  }
  return none;
}

/* ─────────────── save / delete ─────────────── */

function localRoot() {
  return path.resolve(process.cwd(), env.uploadDir);
}

const SAFE_SEGMENT = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,120}$/;

/** Resolves /api/media/<folder>/<file> segments to an absolute path inside UPLOAD_DIR, or null. */
export function resolveLocalMedia(segments: string[]): string | null {
  if (segments.length !== 2) return null;
  if (!segments.every((s) => SAFE_SEGMENT.test(s) && !s.includes(".."))) return null;
  const root = localRoot();
  const full = path.resolve(root, ...segments);
  if (!full.startsWith(root + path.sep)) return null;
  return full;
}

export function contentTypeForFile(name: string): string | null {
  const ext = name.split(".").pop()?.toLowerCase();
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "avif") return "image/avif";
  return null;
}

function supabasePublicPrefix() {
  return `${env.supabase.url.replace(/\/$/, "")}/storage/v1/object/public/${env.supabase.bucket}/`;
}

/** True for URLs this adapter produced (used to validate URLs coming back from forms). */
export function isOwnUploadUrl(url: string): boolean {
  if (url.startsWith("/api/media/")) return true;
  return !!env.supabase.url && url.startsWith(supabasePublicPrefix());
}

export async function saveUpload(file: File, folder: UploadFolder): Promise<SavedUpload> {
  if (!UPLOAD_FOLDERS.includes(folder)) throw new UploadError("Unknown upload folder.");
  if (!(file instanceof File) || file.size === 0) throw new UploadError("Choose an image to upload.");
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError(`${file.name || "Image"} is larger than 8 MB.`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) throw new UploadError(`${file.name || "That file"} isn't a JPG, PNG, WebP or AVIF image.`);
  const { width, height } = imageSize(bytes, kind);
  const contentType = IMAGE_CONTENT_TYPES[kind];
  const name = `${randomUUID()}.${kind}`;

  if (env.storageProvider === "supabase") {
    const { url, serviceRoleKey, bucket } = env.supabase;
    if (!url || !serviceRoleKey) throw new UploadError("Supabase storage is not configured (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).");
    const objectPath = `${folder}/${name}`;
    const res = await fetch(`${url.replace(/\/$/, "")}/storage/v1/object/${bucket}/${objectPath}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        "x-upsert": "true",
        "Content-Type": contentType,
        "Cache-Control": "max-age=31536000",
      },
      body: bytes,
    });
    if (!res.ok) {
      console.error("[storage] supabase upload failed", res.status, await res.text().catch(() => ""));
      throw new UploadError("Upload to storage failed. Try again.");
    }
    return { url: `${supabasePublicPrefix()}${objectPath}`, contentType, width, height, bytes: file.size };
  }

  const dir = path.join(localRoot(), folder);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), bytes);
  return { url: `/api/media/${folder}/${name}`, contentType, width, height, bytes: file.size };
}

/** Best-effort delete. Never throws. */
export async function deleteUpload(url: string | null | undefined): Promise<void> {
  if (!url) return;
  try {
    if (url.startsWith("/api/media/")) {
      const full = resolveLocalMedia(url.slice("/api/media/".length).split("/"));
      if (full) await unlink(full);
      return;
    }
    if (env.supabase.url && url.startsWith(supabasePublicPrefix())) {
      const objectPath = url.slice(supabasePublicPrefix().length);
      await fetch(`${env.supabase.url.replace(/\/$/, "")}/storage/v1/object/${env.supabase.bucket}/${objectPath}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${env.supabase.serviceRoleKey}` },
      });
    }
  } catch (e) {
    console.warn("[storage] delete failed (ignored)", url, e);
  }
}
