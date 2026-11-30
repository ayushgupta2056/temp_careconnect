import { describe, expect, it } from "vitest";
import { applyBps } from "@/lib/money";
import {
  computePrice,
  DEFAULT_FEE_SETTINGS,
  effectiveGatewayBps,
  quantityErrorMessage,
  validateQuantities,
  type CapacityInput,
  type FeeSettings,
  type PriceBreakdown,
  type PriceLineInput,
  type QuantityError,
} from "@/lib/pricing";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const FIVE_K = (quantity: number, unitPricePaise = 49_900): PriceLineInput => ({
  categoryId: "5k",
  name: "5K",
  unitPricePaise,
  quantity,
});
const TEN_K = (quantity: number): PriceLineInput => ({ categoryId: "10k", name: "10K", unitPricePaise: 29_900, quantity });
const WALK = (quantity: number): PriceLineInput => ({ categoryId: "walk", name: "Walk", unitPricePaise: 0, quantity });

const CLUB_PAYS: FeeSettings["gateway"] = { payer: "club", rateBps: 200, gstOnFeeBps: 1800 };
const USER_PAYS: FeeSettings["gateway"] = { payer: "user", rateBps: 200, gstOnFeeBps: 1800 };
const GST_OFF: FeeSettings["gst"] = { enabled: false, rateBps: 1800, scope: "fees" };
const GST_FEES: FeeSettings["gst"] = { enabled: true, rateBps: 1800, scope: "fees" };
const GST_ALL: FeeSettings["gst"] = { enabled: true, rateBps: 1800, scope: "all" };

function settings(over: Partial<FeeSettings> = {}): FeeSettings {
  return {
    convenienceFee: { mode: "none" },
    gst: GST_OFF,
    gateway: CLUB_PAYS,
    ...over,
  };
}

/** Club-side net after the gateway's (rounded half-up) fee. */
const netAfterGateway = (total: number, effBps: number) => total - applyBps(total, effBps);

function expectAllIntegers(b: PriceBreakdown) {
  const nums = [
    b.quantity,
    b.subtotalPaise,
    b.convenienceFeePaise,
    b.gstPaise,
    b.gatewayFeePaise,
    b.totalPaise,
    b.estimatedGatewayCostPaise,
    b.netToClubPaise,
    ...b.lines.map((l) => l.lineTotalPaise),
  ];
  for (const n of nums) {
    expect(Number.isSafeInteger(n), `${n} should be an integer`).toBe(true);
    expect(n).toBeGreaterThanOrEqual(0);
  }
}

// ---------------------------------------------------------------------------
// effectiveGatewayBps
// ---------------------------------------------------------------------------

describe("effectiveGatewayBps", () => {
  it("adds GST on the gateway fee: 2% + 18% of 2% = 2.36%", () => {
    // 200 + 200 × 1800 / 10000 = 200 + 36 = 236
    expect(effectiveGatewayBps({ payer: "club", rateBps: 200, gstOnFeeBps: 1800 })).toBe(236);
  });

  it("rounds the GST component half-up", () => {
    // 175 × 0.18 = 31.5 -> 32 ; 175 + 32 = 207
    expect(effectiveGatewayBps({ payer: "user", rateBps: 175, gstOnFeeBps: 1800 })).toBe(207);
    // 195 × 0.18 = 35.1 -> 35 ; 195 + 35 = 230
    expect(effectiveGatewayBps({ payer: "user", rateBps: 195, gstOnFeeBps: 1800 })).toBe(230);
  });

  it("handles zero rates", () => {
    expect(effectiveGatewayBps({ payer: "user", rateBps: 0, gstOnFeeBps: 1800 })).toBe(0);
    expect(effectiveGatewayBps({ payer: "user", rateBps: 200, gstOnFeeBps: 0 })).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// computePrice — subtotal / lines
// ---------------------------------------------------------------------------

describe("computePrice — subtotal", () => {
  it("single quantity, defaults (no fees, club pays gateway)", () => {
    const b = computePrice([FIVE_K(1)]);
    expect(b.quantity).toBe(1);
    expect(b.subtotalPaise).toBe(49_900);
    expect(b.convenienceFeePaise).toBe(0);
    expect(b.gstPaise).toBe(0);
    expect(b.gatewayFeePaise).toBe(0);
    expect(b.totalPaise).toBe(49_900);
  });

  it("multiple quantity: ₹499 × 3 = 149700 paise", () => {
    const b = computePrice([FIVE_K(3)], settings());
    expect(b.lines).toEqual([{ ...FIVE_K(3), lineTotalPaise: 149_700 }]);
    expect(b.quantity).toBe(3);
    expect(b.subtotalPaise).toBe(149_700);
    expect(b.totalPaise).toBe(149_700);
  });

  it("mixed categories: 2 × ₹499 + 1 × ₹299 + 2 × ₹0 = 129700 paise, quantity 5", () => {
    // 99800 + 29900 + 0 = 129700
    const b = computePrice([FIVE_K(2), TEN_K(1), WALK(2)], settings());
    expect(b.lines.map((l) => l.lineTotalPaise)).toEqual([99_800, 29_900, 0]);
    expect(b.quantity).toBe(5);
    expect(b.subtotalPaise).toBe(129_700);
    expect(b.totalPaise).toBe(129_700);
  });

  it("drops zero-quantity lines", () => {
    const b = computePrice([FIVE_K(0), TEN_K(2)], settings());
    expect(b.lines.map((l) => l.categoryId)).toEqual(["10k"]);
    expect(b.subtotalPaise).toBe(59_800);
  });

  it("zero-price categories: free event costs nothing, even when the user pays gateway fees", () => {
    const b = computePrice([WALK(4)], settings({ gst: GST_ALL, gateway: USER_PAYS }));
    expect(b.quantity).toBe(4);
    expect(b).toMatchObject({
      subtotalPaise: 0,
      convenienceFeePaise: 0,
      gstPaise: 0,
      gatewayFeePaise: 0,
      totalPaise: 0,
      estimatedGatewayCostPaise: 0,
      netToClubPaise: 0,
    });
  });

  it("empty input gives an all-zero breakdown and no convenience fee", () => {
    const b = computePrice([], settings({ convenienceFee: { mode: "flat", flatPaise: 2000, per: "booking" } }));
    expect(b.lines).toEqual([]);
    expect(b.quantity).toBe(0);
    expect(b.convenienceFeePaise).toBe(0);
    expect(b.totalPaise).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// computePrice — convenience fee
// ---------------------------------------------------------------------------

describe("computePrice — convenience fee", () => {
  it("none", () => {
    const b = computePrice([FIVE_K(3)], settings({ convenienceFee: { mode: "none" } }));
    expect(b.convenienceFeePaise).toBe(0);
    expect(b.totalPaise).toBe(149_700);
  });

  it("flat per booking: ₹20 once regardless of quantity", () => {
    const b = computePrice([FIVE_K(3)], settings({ convenienceFee: { mode: "flat", flatPaise: 2000, per: "booking" } }));
    expect(b.convenienceFeePaise).toBe(2000);
    expect(b.totalPaise).toBe(151_700); // 149700 + 2000
  });

  it("flat per attendee: ₹20 × 3 = 6000 paise", () => {
    const b = computePrice([FIVE_K(3)], settings({ convenienceFee: { mode: "flat", flatPaise: 2000, per: "attendee" } }));
    expect(b.convenienceFeePaise).toBe(6000);
    expect(b.totalPaise).toBe(155_700); // 149700 + 6000
  });

  it("flat per attendee counts free attendees too: ₹10 × 5 = 5000", () => {
    const b = computePrice(
      [FIVE_K(2), TEN_K(1), WALK(2)],
      settings({ convenienceFee: { mode: "flat", flatPaise: 1000, per: "attendee" } }),
    );
    expect(b.convenienceFeePaise).toBe(5000);
  });

  it("percent: 2.5% of 149700 = 3742.5 -> 3743 (half-up)", () => {
    const b = computePrice([FIVE_K(3)], settings({ convenienceFee: { mode: "percent", percentBps: 250 } }));
    expect(b.convenienceFeePaise).toBe(3743);
    expect(b.totalPaise).toBe(153_443); // 149700 + 3743
  });

  it("percent: 2% of 149700 = 2994 (exact)", () => {
    const b = computePrice([FIVE_K(3)], settings({ convenienceFee: { mode: "percent", percentBps: 200 } }));
    expect(b.convenienceFeePaise).toBe(2994);
  });

  it("rejects a negative or fractional flat fee", () => {
    expect(() =>
      computePrice([FIVE_K(1)], settings({ convenienceFee: { mode: "flat", flatPaise: -100, per: "booking" } })),
    ).toThrow();
    expect(() =>
      computePrice([FIVE_K(1)], settings({ convenienceFee: { mode: "flat", flatPaise: 10.5, per: "booking" } })),
    ).toThrow();
  });
});

// ---------------------------------------------------------------------------
// computePrice — GST
// ---------------------------------------------------------------------------

describe("computePrice — GST", () => {
  const FLAT_20 = { mode: "flat", flatPaise: 2000, per: "booking" } as const;

  it("off: no GST even with a convenience fee", () => {
    const b = computePrice([FIVE_K(3)], settings({ convenienceFee: FLAT_20, gst: GST_OFF }));
    expect(b.gstPaise).toBe(0);
    expect(b.totalPaise).toBe(151_700);
  });

  it('scope "fees": 18% of the ₹20 convenience fee = 360', () => {
    const b = computePrice([FIVE_K(3)], settings({ convenienceFee: FLAT_20, gst: GST_FEES }));
    expect(b.gstPaise).toBe(360); // 2000 × 0.18
    expect(b.totalPaise).toBe(152_060); // 149700 + 2000 + 360
  });

  it('scope "fees" with no convenience fee: GST is 0', () => {
    const b = computePrice([FIVE_K(3)], settings({ gst: GST_FEES }));
    expect(b.gstPaise).toBe(0);
    expect(b.totalPaise).toBe(149_700);
  });

  it('scope "all": 18% of (149700 + 2000) = 27306', () => {
    const b = computePrice([FIVE_K(3)], settings({ convenienceFee: FLAT_20, gst: GST_ALL }));
    expect(b.gstPaise).toBe(27_306); // 151700 × 0.18
    expect(b.totalPaise).toBe(179_006); // 151700 + 27306
  });

  it('scope "all" with no convenience fee: 18% of 149700 = 26946', () => {
    const b = computePrice([FIVE_K(3)], settings({ gst: GST_ALL }));
    expect(b.gstPaise).toBe(26_946);
  });

  it("GST on a percent fee: 2.5% -> 3743, then 18% of 3743 = 673.74 -> 674", () => {
    const b = computePrice(
      [FIVE_K(3)],
      settings({ convenienceFee: { mode: "percent", percentBps: 250 }, gst: GST_FEES }),
    );
    expect(b.convenienceFeePaise).toBe(3743);
    expect(b.gstPaise).toBe(674);
    expect(b.totalPaise).toBe(154_117); // 149700 + 3743 + 674
  });
});

// ---------------------------------------------------------------------------
// computePrice — rounding half-up edge cases
// ---------------------------------------------------------------------------

describe("computePrice — exactly-half-paisa rounding", () => {
  it('GST "all" on 25 paise: 4.5 -> 5', () => {
    const b = computePrice([FIVE_K(1, 25)], settings({ gst: GST_ALL }));
    expect(b.gstPaise).toBe(5);
    expect(b.totalPaise).toBe(30);
  });

  it('GST "fees" on a 25 paise flat fee: 4.5 -> 5', () => {
    const b = computePrice(
      [FIVE_K(1, 100)],
      settings({ convenienceFee: { mode: "flat", flatPaise: 25, per: "booking" }, gst: GST_FEES }),
    );
    expect(b.convenienceFeePaise).toBe(25);
    expect(b.gstPaise).toBe(5);
    expect(b.totalPaise).toBe(130); // 100 + 25 + 5
  });

  it("percent fee 0.5% of 100 paise: 0.5 -> 1", () => {
    const b = computePrice([FIVE_K(1, 100)], settings({ convenienceFee: { mode: "percent", percentBps: 50 } }));
    expect(b.convenienceFeePaise).toBe(1);
  });

  it("percent fee 0.4% of 100 paise: 0.4 -> 0", () => {
    const b = computePrice([FIVE_K(1, 100)], settings({ convenienceFee: { mode: "percent", percentBps: 40 } }));
    expect(b.convenienceFeePaise).toBe(0);
  });

  it("estimated gateway cost 1% of 50 paise: 0.5 -> 1", () => {
    const b = computePrice([FIVE_K(1, 50)], settings({ gateway: { payer: "club", rateBps: 100, gstOnFeeBps: 0 } }));
    expect(b.estimatedGatewayCostPaise).toBe(1);
    expect(b.netToClubPaise).toBe(49);
  });

  it("rounds each component independently (never the running total)", () => {
    // subtotal 25; percent fee 2% of 25 = 0.5 -> 1; GST all 18% of 26 = 4.68 -> 5; total 31
    const b = computePrice(
      [FIVE_K(1, 25)],
      settings({ convenienceFee: { mode: "percent", percentBps: 200 }, gst: GST_ALL }),
    );
    expect(b.convenienceFeePaise).toBe(1);
    expect(b.gstPaise).toBe(5);
    expect(b.totalPaise).toBe(31);
  });
});

// ---------------------------------------------------------------------------
// computePrice — gateway fee
// ---------------------------------------------------------------------------

describe('computePrice — gateway payer "club"', () => {
  it("does not change the total; estimates Razorpay's 2.36% cut", () => {
    const b = computePrice([FIVE_K(3)], settings({ gateway: CLUB_PAYS }));
    expect(b.gatewayFeePaise).toBe(0);
    expect(b.totalPaise).toBe(149_700);
    // 149700 × 236 / 10000 = 3532.92 -> 3533
    expect(b.estimatedGatewayCostPaise).toBe(3533);
    // 149700 − 3533 = 146167
    expect(b.netToClubPaise).toBe(146_167);
  });

  it("is the default", () => {
    expect(DEFAULT_FEE_SETTINGS.gateway.payer).toBe("club");
    const b = computePrice([FIVE_K(3)]);
    expect(b.totalPaise).toBe(149_700);
    expect(b.estimatedGatewayCostPaise).toBe(3533);
  });

  it("with fees and GST: total = pre-gateway amount", () => {
    // 149700 + 2000 + 360 = 152060 ; 152060 × 0.0236 = 3588.616 -> 3589 ; net 148471
    const b = computePrice(
      [FIVE_K(3)],
      settings({ convenienceFee: { mode: "flat", flatPaise: 2000, per: "booking" }, gst: GST_FEES, gateway: CLUB_PAYS }),
    );
    expect(b.totalPaise).toBe(152_060);
    expect(b.estimatedGatewayCostPaise).toBe(3589);
    expect(b.netToClubPaise).toBe(148_471);
  });
});

describe('computePrice — gateway payer "user" (gross-up)', () => {
  it("₹499 × 3 grossed up at 2.36%", () => {
    // pre = 149700, effBps = 236.
    // ceil(149700 × 10000 / 9764) = ceil(153318.31) = 153319, but the gateway fee is rounded half-up:
    //   T = 153318: fee = 153318 × 0.0236 = 3618.3048 -> 3618 ; 153318 − 3618 = 149700 >= 149700  OK
    //   T = 153317: fee = 3618.3012 -> 3618 ; 153317 − 3618 = 149699 < 149700                  too low
    // So the minimal total is 153318 and the attendee pays a 3618 paise gateway fee.
    const b = computePrice([FIVE_K(3)], settings({ gateway: USER_PAYS }));
    expect(b.subtotalPaise).toBe(149_700);
    expect(b.totalPaise).toBe(153_318);
    expect(b.gatewayFeePaise).toBe(3618);
    expect(b.estimatedGatewayCostPaise).toBe(3618);
    expect(b.netToClubPaise).toBe(149_700);
  });

  it("mixed categories + per-attendee fee + GST on fees, grossed up", () => {
    // subtotal 129700 ; fee 1000 × 5 = 5000 ; GST 18% × 5000 = 900 ; pre = 135600
    // T = 138877: fee = 3277.4972 -> 3277 ; 138877 − 3277 = 135600  OK
    // T = 138876: fee = 3277.4736 -> 3277 ; 138876 − 3277 = 135599  too low
    const b = computePrice(
      [FIVE_K(2), TEN_K(1), WALK(2)],
      settings({
        convenienceFee: { mode: "flat", flatPaise: 1000, per: "attendee" },
        gst: GST_FEES,
        gateway: USER_PAYS,
      }),
    );
    expect(b.subtotalPaise).toBe(129_700);
    expect(b.convenienceFeePaise).toBe(5000);
    expect(b.gstPaise).toBe(900);
    expect(b.totalPaise).toBe(138_877);
    expect(b.gatewayFeePaise).toBe(3277);
    expect(b.netToClubPaise).toBe(135_600);
  });

  it("zero gateway rate charges nothing extra", () => {
    const b = computePrice([FIVE_K(3)], settings({ gateway: { payer: "user", rateBps: 0, gstOnFeeBps: 1800 } }));
    expect(b.totalPaise).toBe(149_700);
    expect(b.gatewayFeePaise).toBe(0);
  });

  it("total = pre + gatewayFee and gatewayFee is what the gateway will deduct", () => {
    const b = computePrice([FIVE_K(2), TEN_K(1)], settings({ gst: GST_ALL, gateway: USER_PAYS }));
    const pre = b.subtotalPaise + b.convenienceFeePaise + b.gstPaise;
    expect(b.totalPaise).toBe(pre + b.gatewayFeePaise);
    expect(b.estimatedGatewayCostPaise).toBe(b.gatewayFeePaise);
  });

  const gateways: FeeSettings["gateway"][] = [
    USER_PAYS, // 236 bps
    { payer: "user", rateBps: 175, gstOnFeeBps: 1800 }, // 207 bps
    { payer: "user", rateBps: 300, gstOnFeeBps: 1800 }, // 354 bps
    { payer: "user", rateBps: 100, gstOnFeeBps: 0 }, // 100 bps
    { payer: "user", rateBps: 4999, gstOnFeeBps: 0 }, // 49.99% (extreme)
  ];

  for (const g of gateways) {
    const eff = effectiveGatewayBps(g);
    it(`is the minimal gross-up for every pre-gateway amount 1..20000 and large amounts (eff ${eff} bps)`, () => {
      const pres = [
        ...Array.from({ length: 20_000 }, (_, i) => i + 1),
        49_900,
        149_700,
        999_999,
        12_345_678,
        100_000_000,
      ];
      for (const pre of pres) {
        const b = computePrice([FIVE_K(1, pre)], settings({ gateway: g }));
        const t = b.totalPaise;
        // Club nets at least the pre-gateway amount after the (rounded) gateway deduction...
        if (netAfterGateway(t, eff) < pre) throw new Error(`pre=${pre} total=${t}: club nets too little`);
        // ...and one paisa less would not be enough (minimal gross-up).
        if (netAfterGateway(t - 1, eff) >= pre) throw new Error(`pre=${pre} total=${t}: not minimal`);
        // With a monotone step-of-0-or-1 net function, minimal => club nets exactly pre.
        if (b.netToClubPaise !== pre) throw new Error(`pre=${pre}: net ${b.netToClubPaise}`);
        if (b.gatewayFeePaise !== t - pre) throw new Error(`pre=${pre}: gateway fee mismatch`);
      }
    });
  }

  it("rejects a gateway rate of 100% or more", () => {
    expect(() =>
      computePrice([FIVE_K(1)], settings({ gateway: { payer: "user", rateBps: 10_000, gstOnFeeBps: 0 } })),
    ).toThrow(/below 100%/);
    expect(() =>
      computePrice([FIVE_K(1)], settings({ gateway: { payer: "user", rateBps: 8500, gstOnFeeBps: 1800 } })),
    ).toThrow(/below 100%/); // 8500 + 1530 = 10030
  });
});

// ---------------------------------------------------------------------------
// computePrice — invariants & input validation
// ---------------------------------------------------------------------------

describe("computePrice — invariants", () => {
  it("every output is a non-negative integer across a grid of settings", () => {
    const fees: FeeSettings["convenienceFee"][] = [
      { mode: "none" },
      { mode: "flat", flatPaise: 1999, per: "booking" },
      { mode: "flat", flatPaise: 1999, per: "attendee" },
      { mode: "percent", percentBps: 333 },
    ];
    const gsts = [GST_OFF, GST_FEES, GST_ALL, { enabled: true, rateBps: 1234, scope: "all" as const }];
    const gws = [CLUB_PAYS, USER_PAYS, { payer: "user" as const, rateBps: 199, gstOnFeeBps: 1777 }];
    const carts: PriceLineInput[][] = [
      [FIVE_K(1)],
      [FIVE_K(3)],
      [FIVE_K(2), TEN_K(1), WALK(2)],
      [WALK(3)],
      [FIVE_K(7, 12_345)],
      [FIVE_K(1, 1)],
    ];
    for (const convenienceFee of fees)
      for (const gst of gsts)
        for (const gateway of gws)
          for (const cart of carts) {
            const b = computePrice(cart, { convenienceFee, gst, gateway });
            expectAllIntegers(b);
            expect(b.totalPaise).toBe(b.subtotalPaise + b.convenienceFeePaise + b.gstPaise + b.gatewayFeePaise);
            expect(b.netToClubPaise).toBe(b.totalPaise - b.estimatedGatewayCostPaise);
          }
  });

  it("does not mutate its input", () => {
    const input = [FIVE_K(2), TEN_K(0)];
    const copy = structuredClone(input);
    computePrice(input, settings({ gateway: USER_PAYS }));
    expect(input).toEqual(copy);
  });
});

describe("computePrice — invalid input throws", () => {
  it("negative price", () => {
    expect(() => computePrice([FIVE_K(1, -100)])).toThrow(/price of 5K/);
  });

  it("fractional price", () => {
    expect(() => computePrice([FIVE_K(1, 499.5)])).toThrow(/price of 5K/);
  });

  it("negative quantity", () => {
    expect(() => computePrice([FIVE_K(-1)])).toThrow(/Invalid quantity/);
    expect(() => computePrice([FIVE_K(2), TEN_K(-1)])).toThrow(/Invalid quantity for 10K/);
  });

  it("fractional quantity", () => {
    expect(() => computePrice([FIVE_K(1.5)])).toThrow(/Invalid quantity/);
    expect(() => computePrice([FIVE_K(0.5)])).toThrow(/Invalid quantity/);
  });

  it("non-finite quantity", () => {
    expect(() => computePrice([FIVE_K(Number.NaN)])).toThrow(/Invalid quantity/);
    expect(() => computePrice([FIVE_K(Number.POSITIVE_INFINITY)])).toThrow(/Invalid quantity/);
  });
});

// ---------------------------------------------------------------------------
// validateQuantities / quantityErrorMessage
// ---------------------------------------------------------------------------

describe("validateQuantities", () => {
  const cap: CapacityInput = {
    maxPerBooking: 4,
    eventRemaining: 10,
    categories: [
      { id: "5k", name: "5K", remaining: 6 },
      { id: "10k", name: "10K", remaining: 0 },
      { id: "walk", name: "Walk", remaining: 2 },
    ],
  };

  it("valid request returns null", () => {
    expect(validateQuantities({ "5k": 2, walk: 1 }, cap)).toBeNull();
  });

  it("accepts exactly max-per-booking and exactly the category remaining", () => {
    expect(validateQuantities({ "5k": 2, walk: 2 }, cap)).toBeNull();
  });

  it("ignores zero quantities (even for sold-out categories)", () => {
    expect(validateQuantities({ "5k": 1, "10k": 0 }, cap)).toBeNull();
  });

  it("EMPTY when nothing (or only zeros) requested", () => {
    expect(validateQuantities({}, cap)).toEqual({ code: "EMPTY" });
    expect(validateQuantities({ "5k": 0, walk: 0 }, cap)).toEqual({ code: "EMPTY" });
  });

  it("OVER_MAX when total exceeds max per booking", () => {
    expect(validateQuantities({ "5k": 5 }, cap)).toEqual({ code: "OVER_MAX", max: 4 });
    expect(validateQuantities({ "5k": 3, walk: 2 }, cap)).toEqual({ code: "OVER_MAX", max: 4 });
  });

  it("CATEGORY_FULL when a category has fewer spots than requested", () => {
    expect(validateQuantities({ "10k": 1 }, cap)).toEqual({
      code: "CATEGORY_FULL",
      categoryId: "10k",
      name: "10K",
      remaining: 0,
    });
    expect(validateQuantities({ walk: 3 }, cap)).toEqual({
      code: "CATEGORY_FULL",
      categoryId: "walk",
      name: "Walk",
      remaining: 2,
    });
  });

  it("EVENT_FULL when the event has fewer spots than the total", () => {
    const tight: CapacityInput = { ...cap, eventRemaining: 3 };
    expect(validateQuantities({ "5k": 2, walk: 2 }, tight)).toEqual({ code: "EVENT_FULL", remaining: 3 });
    expect(validateQuantities({ "5k": 1 }, { ...cap, eventRemaining: 0 })).toEqual({ code: "EVENT_FULL", remaining: 0 });
  });

  it("UNKNOWN_CATEGORY for an id that does not exist", () => {
    expect(validateQuantities({ marathon: 1 }, cap)).toEqual({ code: "UNKNOWN_CATEGORY", categoryId: "marathon" });
  });
});

describe("quantityErrorMessage", () => {
  const errors: QuantityError[] = [
    { code: "EMPTY" },
    { code: "OVER_MAX", max: 4 },
    { code: "EVENT_FULL", remaining: 0 },
    { code: "EVENT_FULL", remaining: 3 },
    { code: "CATEGORY_FULL", categoryId: "10k", name: "10K", remaining: 0 },
    { code: "CATEGORY_FULL", categoryId: "walk", name: "Walk", remaining: 2 },
    { code: "UNKNOWN_CATEGORY", categoryId: "x" },
  ];

  it("returns a non-empty string for every error", () => {
    for (const e of errors) {
      const msg = quantityErrorMessage(e);
      expect(typeof msg).toBe("string");
      expect(msg.trim().length).toBeGreaterThan(0);
    }
  });

  it("includes the relevant numbers and names", () => {
    expect(quantityErrorMessage({ code: "OVER_MAX", max: 4 })).toContain("4");
    expect(quantityErrorMessage({ code: "EVENT_FULL", remaining: 3 })).toContain("3");
    expect(quantityErrorMessage({ code: "EVENT_FULL", remaining: 0 })).toMatch(/sold out/i);
    expect(quantityErrorMessage({ code: "CATEGORY_FULL", categoryId: "10k", name: "10K", remaining: 0 })).toBe(
      "10K is sold out.",
    );
    expect(quantityErrorMessage({ code: "CATEGORY_FULL", categoryId: "walk", name: "Walk", remaining: 2 })).toBe(
      "Only 2 spots left in Walk.",
    );
  });
});
