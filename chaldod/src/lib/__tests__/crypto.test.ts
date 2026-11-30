import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  BOOKING_CODE_RE,
  CODE_ALPHABET,
  generateBookingCode,
  hmacHex,
  normaliseBookingCode,
  safeEqual,
} from "@/lib/crypto";

const EXPECTED_FORMAT = /^CHD-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/;

describe("CODE_ALPHABET", () => {
  it("has 31 unique, unambiguous characters", () => {
    expect(CODE_ALPHABET).toBe("23456789ABCDEFGHJKMNPQRSTUVWXYZ");
    expect(new Set(CODE_ALPHABET).size).toBe(31);
    for (const ch of "01OIL") expect(CODE_ALPHABET).not.toContain(ch);
  });
});

describe("generateBookingCode", () => {
  const samples = Array.from({ length: 1000 }, () => generateBookingCode());

  it("always matches CHD-XXXXXX with the unambiguous alphabet", () => {
    for (const code of samples) {
      expect(code).toMatch(EXPECTED_FORMAT);
      expect(BOOKING_CODE_RE.test(code)).toBe(true);
    }
  });

  it("never contains 0, O, 1, I or L in the random part", () => {
    for (const code of samples) expect(code.slice(4)).not.toMatch(/[0O1IL]/);
  });

  it("is effectively unique (31^6 ≈ 887M space)", () => {
    // Birthday bound for 1000 draws: P(collision) ≈ 1000² / (2 × 887M) ≈ 0.06% — allow at most 1.
    expect(new Set(samples).size).toBeGreaterThanOrEqual(999);
  });
});

describe("BOOKING_CODE_RE", () => {
  it("rejects malformed codes", () => {
    for (const bad of ["CHD-7K3P9", "CHD-7K3P9QX", "chd-7k3p9q", "CHD7K3P9Q", "CHD-7K3P0Q", "CHD-7K3PIQ", "XYZ-7K3P9Q", " CHD-7K3P9Q"]) {
      expect(BOOKING_CODE_RE.test(bad), bad).toBe(false);
    }
  });
});

describe("normaliseBookingCode", () => {
  it.each([
    ["chd-7k3p9q", "CHD-7K3P9Q"],
    ["7K3P9Q", "CHD-7K3P9Q"],
    [" CHD 7K3P9Q ", "CHD-7K3P9Q"],
    ["CHD7K3P9Q", "CHD-7K3P9Q"],
    ["CHD-7K3P9Q", "CHD-7K3P9Q"],
    ["7k3 p9q", "CHD-7K3P9Q"],
  ])("%j -> %s", (input, expected) => {
    const out = normaliseBookingCode(input);
    expect(out).toBe(expected);
    expect(BOOKING_CODE_RE.test(out)).toBe(true);
  });
});

describe("safeEqual", () => {
  it("true for identical strings", () => {
    expect(safeEqual("abc123", "abc123")).toBe(true);
    expect(safeEqual("", "")).toBe(true);
  });

  it("false for same-length different strings", () => {
    expect(safeEqual("abc123", "abc124")).toBe(false);
    expect(safeEqual("Abc123", "abc123")).toBe(false);
  });

  it("false for different lengths (without throwing)", () => {
    expect(safeEqual("abc", "abcd")).toBe(false);
    expect(safeEqual("abcd", "abc")).toBe(false);
    expect(safeEqual("", "a")).toBe(false);
  });
});

describe("hmacHex", () => {
  it("matches node:crypto HMAC-SHA256 hex", () => {
    const expected = createHmac("sha256", "secret").update("data").digest("hex");
    expect(hmacHex("secret", "data")).toBe(expected);
    expect(hmacHex("secret", "data")).toMatch(/^[a-f0-9]{64}$/);
  });
});
