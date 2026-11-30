"use client";

export const ACCEPT_IMAGES = "image/jpeg,image/png,image/webp,image/avif";
export const MAX_MB = 8;

export type Uploaded = { url: string; width: number | null; height: number | null };

/** Uploads one file to an admin upload endpoint and returns the parsed JSON (throws with a friendly message). */
export async function uploadImage(file: File, folder: "events" | "content" | "gallery", endpoint = "/api/admin/upload", extra?: Record<string, string>): Promise<Uploaded & Record<string, unknown>> {
  if (file.size > MAX_MB * 1024 * 1024) throw new Error(`${file.name} is larger than ${MAX_MB} MB.`);
  const fd = new FormData();
  fd.set("file", file);
  fd.set("folder", folder);
  for (const [k, v] of Object.entries(extra ?? {})) fd.set(k, v);
  const res = await fetch(endpoint, { method: "POST", body: fd });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Upload failed. Try again.");
  return json;
}
