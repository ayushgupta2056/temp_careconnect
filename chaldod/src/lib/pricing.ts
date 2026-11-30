import { applyBps, assertPaise, divCeil, type Paise } from "./money";

/**
 * Pure pricing engine — the ONLY place a booking total is computed.
 * The server calls this with prices loaded from the database; the client never
 * sends prices.
 *
 * Order of operations (each step rounds half-up per component, see money.ts):
 *   1. subtotal          = Σ unitPrice × qty
 *   2. convenience fee   = flat (per booking or per attendee) OR percent of subtotal
 *   3. GST               = rate × (convenience fee)            when scope = "fees"
 *                          rate × (subtotal + convenience fee) when scope = "all"
 *   4. gateway fee       = only when the attendee pays the Razorpay fee. Grossed up so the
 *                          club nets exactly the pre-gateway amount:
 *                          total = smallest T with T − round_half_up(T × effectiveBps) ≥ pre
 *                          (start at ceil(pre × 10000 / (10000 − effectiveBps)), step down ≤ 1)
 *                          effectiveBps = rateBps + rateBps × gstOnFeeBps / 10000 (rounded half-up)
 *   5. total             = subtotal + convenience fee + GST + gateway fee
 * Estimated gateway cost (what Razorpay deducts) = total × effectiveBps, half-up.
 */

export type FeeSettings = {
  convenienceFee:
    | { mode: "none" }
    | { mode: "flat"; flatPaise: Paise; per: "booking" | "attendee" }
    | { mode: "percent"; percentBps: number };
  gst: { enabled: boolean; rateBps: number; scope: "fees" | "all" };
  gateway: { payer: "user" | "club"; rateBps: number; gstOnFeeBps: number };
};

export const DEFAULT_FEE_SETTINGS: FeeSettings = {
  convenienceFee: { mode: "none" },
  gst: { enabled: false, rateBps: 1800, scope: "fees" },
  gateway: { payer: "club", rateBps: 200, gstOnFeeBps: 1800 },
};

export type PriceLineInput = {
  categoryId: string;
  name: string;
  unitPricePaise: Paise;
  quantity: number;
};

export type PriceLine = PriceLineInput & { lineTotalPaise: Paise };

export type PriceBreakdown = {
  lines: PriceLine[];
  quantity: number;
  subtotalPaise: Paise;
  convenienceFeePaise: Paise;
  gstPaise: Paise;
  gatewayFeePaise: Paise; // charged to the attendee (0 when club pays)
  totalPaise: Paise;
  estimatedGatewayCostPaise: Paise; // what Razorpay will deduct from the payout
  netToClubPaise: Paise;
};

export function effectiveGatewayBps(g: FeeSettings["gateway"]): number {
  return g.rateBps + applyBps(g.rateBps, g.gstOnFeeBps);
}

export function computePrice(input: PriceLineInput[], settings: FeeSettings = DEFAULT_FEE_SETTINGS): PriceBreakdown {
  for (const l of input) {
    // Validate before filtering so negative / NaN quantities are rejected, not silently dropped.
    if (!Number.isSafeInteger(l.quantity) || l.quantity < 0) throw new Error(`Invalid quantity for ${l.name}`);
  }
  const lines: PriceLine[] = input
    .filter((l) => l.quantity > 0)
    .map((l) => {
      assertPaise(l.unitPricePaise, `price of ${l.name}`);
      return { ...l, lineTotalPaise: l.unitPricePaise * l.quantity };
    });

  const quantity = lines.reduce((n, l) => n + l.quantity, 0);
  const subtotalPaise = lines.reduce((n, l) => n + l.lineTotalPaise, 0);

  let convenienceFeePaise = 0;
  const cf = settings.convenienceFee;
  if (quantity > 0) {
    if (cf.mode === "flat") {
      assertPaise(cf.flatPaise, "flat convenience fee");
      convenienceFeePaise = cf.per === "attendee" ? cf.flatPaise * quantity : cf.flatPaise;
    } else if (cf.mode === "percent") {
      convenienceFeePaise = applyBps(subtotalPaise, cf.percentBps);
    }
  }

  let gstPaise = 0;
  if (settings.gst.enabled) {
    const base = settings.gst.scope === "all" ? subtotalPaise + convenienceFeePaise : convenienceFeePaise;
    gstPaise = applyBps(base, settings.gst.rateBps);
  }

  const prePaise = subtotalPaise + convenienceFeePaise + gstPaise;
  const effBps = effectiveGatewayBps(settings.gateway);
  if (effBps >= 10_000) throw new Error("Gateway fee rate must be below 100%");

  let totalPaise = prePaise;
  let gatewayFeePaise = 0;
  if (settings.gateway.payer === "user" && prePaise > 0) {
    totalPaise = divCeil(prePaise * 10_000, 10_000 - effBps);
    // The ceiling is exact for an unrounded fee, but the fee is rounded half-up, so the
    // ceiling can overshoot by 1 paisa. Step down to the smallest total that still nets prePaise.
    while (totalPaise - 1 - applyBps(totalPaise - 1, effBps) >= prePaise) totalPaise--;
    gatewayFeePaise = totalPaise - prePaise;
  }

  const estimatedGatewayCostPaise = applyBps(totalPaise, effBps);
  return {
    lines,
    quantity,
    subtotalPaise,
    convenienceFeePaise,
    gstPaise,
    gatewayFeePaise,
    totalPaise,
    estimatedGatewayCostPaise,
    netToClubPaise: totalPaise - estimatedGatewayCostPaise,
  };
}

export type CapacityInput = {
  maxPerBooking: number;
  eventRemaining: number;
  categories: { id: string; name: string; remaining: number }[];
};

export type QuantityError =
  | { code: "EMPTY" }
  | { code: "OVER_MAX"; max: number }
  | { code: "EVENT_FULL"; remaining: number }
  | { code: "CATEGORY_FULL"; categoryId: string; name: string; remaining: number }
  | { code: "UNKNOWN_CATEGORY"; categoryId: string };

/** Validates requested quantities against max-per-booking and remaining capacity. */
export function validateQuantities(requested: Record<string, number>, cap: CapacityInput): QuantityError | null {
  const entries = Object.entries(requested).filter(([, q]) => q > 0);
  const total = entries.reduce((n, [, q]) => n + q, 0);
  if (total <= 0) return { code: "EMPTY" };
  if (total > cap.maxPerBooking) return { code: "OVER_MAX", max: cap.maxPerBooking };
  for (const [id, q] of entries) {
    const c = cap.categories.find((x) => x.id === id);
    if (!c) return { code: "UNKNOWN_CATEGORY", categoryId: id };
    if (q > c.remaining) return { code: "CATEGORY_FULL", categoryId: id, name: c.name, remaining: c.remaining };
  }
  if (total > cap.eventRemaining) return { code: "EVENT_FULL", remaining: cap.eventRemaining };
  return null;
}

export function quantityErrorMessage(e: QuantityError): string {
  switch (e.code) {
    case "EMPTY":
      return "Pick at least one runner.";
    case "OVER_MAX":
      return `You can book up to ${e.max} people in one go.`;
    case "EVENT_FULL":
      return e.remaining === 0 ? "This run just sold out." : `Only ${e.remaining} spots left for this run.`;
    case "CATEGORY_FULL":
      return e.remaining === 0 ? `${e.name} is sold out.` : `Only ${e.remaining} spots left in ${e.name}.`;
    case "UNKNOWN_CATEGORY":
      return "That run category no longer exists. Refresh and try again.";
  }
}
