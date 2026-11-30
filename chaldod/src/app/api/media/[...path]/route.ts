import { readFile, stat } from "node:fs/promises";
import { contentTypeForFile, resolveLocalMedia } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** Serves locally stored uploads (STORAGE_PROVIDER=local). File names are random UUIDs → cache forever. */
export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await ctx.params;
  const full = resolveLocalMedia(segments ?? []);
  const type = full ? contentTypeForFile(full) : null;
  if (!full || !type) return new Response("Not found", { status: 404 });
  try {
    const info = await stat(full);
    if (!info.isFile()) return new Response("Not found", { status: 404 });
    const body = await readFile(full);
    return new Response(new Uint8Array(body), {
      headers: {
        "Content-Type": type,
        "Content-Length": String(info.size),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'none'; sandbox",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
