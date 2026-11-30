import type { NextRequest } from "next/server";
import { eventEnd, loadConfirmedTicket, mapsLink, ticketLinks, venueLine } from "@/lib/tickets";
import { buildIcs } from "@/lib/ics";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, ctx: RouteContext<"/api/tickets/[code]/calendar.ics">) {
  const { code } = await ctx.params;
  const d = await loadConfirmedTicket(code, req.nextUrl.searchParams.get("t"));
  if (!d) return new Response("Not found", { status: 404 });
  const { booking, event, attendees } = d;
  const links = ticketLinks(booking.code);
  const ics = buildIcs({
    uid: `${booking.code}@chaldod`,
    start: event.startsAt,
    end: eventEnd(event),
    summary: `Chal Dod: ${event.title}`,
    location: venueLine(event),
    url: links.page,
    description: [
      `Booking ID: ${booking.code}`,
      `Runners: ${attendees.map((a) => `${a.fullName} (${a.categoryName})`).join(", ")}`,
      `Your ticket + QR: ${links.page}`,
      `Map: ${mapsLink(event)}`,
      "Arrive 30 minutes before flag-off for check-in.",
    ].join("\n"),
    alarmDescription: `Tomorrow: ${event.title}. Keep your QR handy!`,
  });
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="chaldod-${booking.code}.ics"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
