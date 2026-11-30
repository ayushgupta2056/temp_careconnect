import { z } from "zod";
import { errorResponse, json, rateLimited } from "@/lib/api";
import { startPayment } from "@/lib/services/bookings";

/** Retry payment on the same booking while its seat hold is valid. */
export async function POST(_req: Request, ctx: RouteContext<"/api/bookings/[id]/pay">) {
  const limited = await rateLimited("pay", 20, 10 * 60_000);
  if (limited) return limited;
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return json({ error: "Booking not found." }, 404);
  try {
    return json({ checkout: await startPayment(id) });
  } catch (e) {
    return errorResponse(e);
  }
}
