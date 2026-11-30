import type { NextRequest } from "next/server";
import { renderTicketImage } from "@/lib/ticket-image";
import { loadConfirmedTicket } from "@/lib/tickets";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, ctx: RouteContext<"/api/tickets/[code]/ticket.png">) {
  const { code } = await ctx.params;
  const d = await loadConfirmedTicket(code, req.nextUrl.searchParams.get("t"));
  if (!d) return new Response("Not found", { status: 404 });
  try {
    return await renderTicketImage(d, {
      "Content-Disposition": `attachment; filename="chaldod-${d.booking.code}.png"`,
      "Cache-Control": "private, max-age=3600",
      "X-Robots-Tag": "noindex",
    });
  } catch (e) {
    console.error("[tickets] bib render failed", e);
    return new Response("Could not render ticket", { status: 500 });
  }
}
