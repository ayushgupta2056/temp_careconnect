import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema as s } from "../db";
import { computePrice, quantityErrorMessage, validateQuantities, type PriceBreakdown } from "../pricing";
import { toFeeSettings } from "../settings";
import { getSettings } from "./settings";

/** Server-side quote for the review step. Prices always come from the DB; nothing is reserved. */
export async function quote(eventId: string, counts: Record<string, number>): Promise<{ ok: true; pricing: PriceBreakdown } | { ok: false; error: string }> {
  const db = await getDb();
  const [event] = await db.select().from(s.events).where(eq(s.events.id, eventId));
  if (!event || event.status !== "published") return { ok: false, error: "This run isn't open for booking." };
  const cats = (await db.select().from(s.runCategories).where(eq(s.runCategories.eventId, eventId))).filter((c) => c.active);
  const err = validateQuantities(counts, {
    maxPerBooking: event.maxPerBooking,
    eventRemaining: event.capacity - event.seatsHeld - event.seatsSold,
    categories: cats.map((c) => ({ id: c.id, name: c.name, remaining: c.capacity - c.seatsHeld - c.seatsSold })),
  });
  if (err) return { ok: false, error: quantityErrorMessage(err) };
  const pricing = computePrice(
    cats
      .filter((c) => (counts[c.id] ?? 0) > 0)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => ({ categoryId: c.id, name: c.name, unitPricePaise: c.pricePaise, quantity: counts[c.id] })),
    toFeeSettings(await getSettings()),
  );
  return { ok: true, pricing };
}
