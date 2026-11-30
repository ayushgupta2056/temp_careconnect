import type { NextRequest } from "next/server";
import { env } from "@/lib/env";
import { qrPngBuffer } from "@/lib/qr";
import { signQrToken } from "@/lib/qr-token";
import { loadConfirmedTicket } from "@/lib/tickets";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, ctx: RouteContext<"/api/tickets/[code]/qr.png">) {
  const { code } = await ctx.params;
  const d = await loadConfirmedTicket(code, req.nextUrl.searchParams.get("t"));
  if (!d) return new Response("Not found", { status: 404 });
  const png = await qrPngBuffer(signQrToken(d.booking.code, env.qrSecret), 600);
  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, max-age=3600",
      "Content-Disposition": `inline; filename="chaldod-qr-${d.booking.code}.png"`,
      "X-Robots-Tag": "noindex",
    },
  });
}
