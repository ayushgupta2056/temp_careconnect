import { describe, expect, it } from "vitest";
import {
  applyBps,
  assertPaise,
  divCeil,
  divRoundHalfUp,
  formatINR,
  paiseToRupeeString,
  rupeesToPaise,
} from "@/lib/money";

describe("divRoundHalfUp", () => {
  it("divides exactly when there is no remainder", () => {
    expect(divRoundHalfUp(100, 10)).toBe(10);
    expect(divRoundHalfUp(0, 7)).toBe(0);
  });

  it("rounds below half down and half-or-above up (not banker's rounding)", () => {
    expect(divRoundHalfUp(14, 10)).toBe(1); // 1.4 -> 1
    expect(divRoundHalfUp(15, 10)).toBe(2); // 1.5 -> 2
    expect(divRoundHalfUp(25, 10)).toBe(3); // 2.5 -> 3 (banker's would give 2)
    expect(divRoundHalfUp(16, 10)).toBe(2); // 1.6 -> 2
    expect(divRoundHalfUp(1, 2)).toBe(1); // 0.5 -> 1
    expect(divRoundHalfUp(1, 3)).toBe(0); // 0.33 -> 0
    expect(divRoundHalfUp(2, 3)).toBe(1); // 0.67 -> 1
  });

  it("rejects non-positive divisors", () => {
    expect(() => divRoundHalfUp(1, 0)).toThrow();
    expect(() => divRoundHalfUp(1, -1)).toThrow();
  });
});

describe("divCeil", () => {
  it("rounds any remainder up", () => {
    expect(divCeil(10, 5)).toBe(2);
    expect(divCeil(11, 5)).toBe(3);
    expect(divCeil(14, 5)).toBe(3);
    expect(divCeil(1, 10_000)).toBe(1);
    expect(divCeil(0, 3)).toBe(0);
  });

  it("rejects non-positive divisors", () => {
    expect(() => divCeil(1, 0)).toThrow();
  });
});

describe("applyBps", () => {
  it("computes amount × bps / 10000", () => {
    expect(applyBps(10_000, 1800)).toBe(1800); // 18% of ₹100 = ₹18
    expect(applyBps(149_700, 200)).toBe(2994); // 2% of ₹1497 = ₹29.94
    expect(applyBps(12_345, 0)).toBe(0);
    expect(applyBps(0, 1800)).toBe(0);
  });

  it("rounds exactly-half paise up", () => {
    expect(applyBps(5, 1000)).toBe(1); // 0.5 -> 1
    expect(applyBps(25, 1800)).toBe(5); // 4.5 -> 5
    expect(applyBps(149_700, 250)).toBe(3743); // 3742.5 -> 3743
    expect(applyBps(4, 1000)).toBe(0); // 0.4 -> 0
  });

  it("rejects negative / fractional amounts and bps", () => {
    expect(() => applyBps(-1, 100)).toThrow();
    expect(() => applyBps(1.5, 100)).toThrow();
    expect(() => applyBps(100, -1)).toThrow();
    expect(() => applyBps(100, 1.5)).toThrow();
  });
});

describe("assertPaise", () => {
  it("accepts non-negative safe integers and rejects the rest", () => {
    expect(() => assertPaise(0)).not.toThrow();
    expect(() => assertPaise(49_900)).not.toThrow();
    expect(() => assertPaise(-1)).toThrow();
    expect(() => assertPaise(0.5)).toThrow();
    expect(() => assertPaise(Number.NaN)).toThrow();
    expect(() => assertPaise(Number.MAX_SAFE_INTEGER + 1)).toThrow();
  });
});

describe("formatINR", () => {
  it("drops the decimals for whole rupees", () => {
    expect(formatINR(49_900)).toBe("₹499");
    expect(formatINR(0)).toBe("₹0");
  });

  it("shows two decimals when there are paise", () => {
    expect(formatINR(49_950)).toBe("₹499.50");
    expect(formatINR(49_905)).toBe("₹499.05");
    expect(formatINR(5)).toBe("₹0.05");
  });

  it("uses Indian digit grouping", () => {
    expect(formatINR(12_345_600)).toBe("₹1,23,456");
    expect(formatINR(12_345_678)).toBe("₹1,23,456.78");
  });
});

describe("rupeesToPaise", () => {
  it("parses admin-typed rupee strings", () => {
    expect(rupeesToPaise("499")).toBe(49_900);
    expect(rupeesToPaise("499.5")).toBe(49_950);
    expect(rupeesToPaise("499.05")).toBe(49_905);
    expect(rupeesToPaise("₹1,299.00")).toBe(129_900);
    expect(rupeesToPaise(" 0 ")).toBe(0);
    expect(rupeesToPaise(250)).toBe(25_000);
  });

  it("rejects invalid input", () => {
    for (const bad of ["", "abc", "-5", "1.234", "1.", ".5", "1e3"]) {
      expect(() => rupeesToPaise(bad), bad).toThrow();
    }
  });
});

describe("paiseToRupeeString", () => {
  it("renders an editable rupee string", () => {
    expect(paiseToRupeeString(49_900)).toBe("499");
    expect(paiseToRupeeString(49_950)).toBe("499.50");
    expect(paiseToRupeeString(5)).toBe("0.05");
    expect(paiseToRupeeString(0)).toBe("0");
  });

  it("round-trips with rupeesToPaise", () => {
    for (const p of [0, 1, 99, 100, 49_950, 129_900, 1_234_567]) {
      expect(rupeesToPaise(paiseToRupeeString(p))).toBe(p);
    }
  });
});
