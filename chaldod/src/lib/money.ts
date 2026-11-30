/**
 * Money helpers. ALL amounts are integers in paise (₹1 = 100 paise).
 *
 * Rounding rule (documented, tested): every percentage is computed on integer
 * paise and rounded HALF-UP to the nearest paisa, per component, at the moment
 * that component is calculated. We never round a running total.
 * Percentages are expressed in basis points (1% = 100 bps) so rates are integers too.
 */

export type Paise = number;

export function assertPaise(n: number, label = "amount"): asserts n is Paise {
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new Error(`${label} must be a non-negative integer number of paise, got ${n}`);
  }
}

/** Integer division of n/d rounded half-up. n, d must be non-negative safe integers. */
export function divRoundHalfUp(n: number, d: number): number {
  if (d <= 0) throw new Error("divisor must be positive");
  const q = Math.trunc(n / d);
  const r = n - q * d;
  return r * 2 >= d ? q + 1 : q;
}

/** Integer division rounded up (ceiling). */
export function divCeil(n: number, d: number): number {
  if (d <= 0) throw new Error("divisor must be positive");
  const q = Math.trunc(n / d);
  return n - q * d > 0 ? q + 1 : q;
}

/** amount × bps / 10000, rounded half-up. */
export function applyBps(amount: Paise, bps: number): Paise {
  assertPaise(amount);
  if (!Number.isSafeInteger(bps) || bps < 0) throw new Error("bps must be a non-negative integer");
  return divRoundHalfUp(amount * bps, 10_000);
}

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** Display only. 49900 → "₹499", 49950 → "₹499.50" */
export function formatINR(paise: Paise): string {
  const rupees = Math.trunc(paise / 100);
  const rem = paise % 100;
  if (rem === 0) return inr.format(rupees).replace(/\.00$/, "");
  return `₹${rupees.toLocaleString("en-IN")}.${String(rem).padStart(2, "0")}`;
}

/** Parse a rupee string typed by an admin ("499", "499.5", "₹1,299.00") into paise. */
export function rupeesToPaise(input: string | number): Paise {
  const s = String(input).replace(/[₹,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) throw new Error(`Invalid rupee amount: ${input}`);
  const [whole, frac = ""] = s.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

export function paiseToRupeeString(paise: Paise): string {
  const rem = paise % 100;
  return rem === 0 ? String(paise / 100) : `${Math.trunc(paise / 100)}.${String(rem).padStart(2, "0")}`;
}
