import { describe, expect, it } from "vitest";
import {
  QR_PREFIX,
  signQrToken,
  ticketAccessToken,
  verifyQrToken,
  verifyTicketAccessToken,
} from "@/lib/qr-token";

const SECRET = "test-qr-secret-0123456789abcdef";
const CODE = "CHD-7K3P9Q";

/** Flip one character of a base64url string to a different base64url character. */
function flipChar(s: string, i: number): string {
  const c = s[i] === "A" ? "B" : "A";
  return s.slice(0, i) + c + s.slice(i + 1);
}

describe("signQrToken / verifyQrToken", () => {
  const token = signQrToken(CODE, SECRET);

  it("produces CHALDOD:v1:<code>.<43-char base64url sig>", () => {
    expect(token.startsWith(QR_PREFIX)).toBe(true);
    expect(token).toMatch(/^CHALDOD:v1:CHD-7K3P9Q\.[A-Za-z0-9_-]{43}$/);
  });

  it("is deterministic", () => {
    expect(signQrToken(CODE, SECRET)).toBe(token);
  });

  it("round-trips", () => {
    expect(verifyQrToken(token, SECRET)).toEqual({ ok: true, bookingCode: CODE });
  });

  it("tolerates surrounding whitespace from scanners", () => {
    expect(verifyQrToken(`  ${token}\n`, SECRET)).toEqual({ ok: true, bookingCode: CODE });
  });

  it("refuses to sign an invalid booking code", () => {
    expect(() => signQrToken("CHD-0000", SECRET)).toThrow();
    expect(() => signQrToken("chd-7k3p9q", SECRET)).toThrow();
  });

  it("rejects a tampered booking code (valid format, wrong signature)", () => {
    const sig = token.split(".")[1];
    expect(verifyQrToken(`${QR_PREFIX}CHD-7K3P9R.${sig}`, SECRET)).toEqual({ ok: false, reason: "SIGNATURE" });
  });

  it("rejects a tampered signature", () => {
    const dot = token.lastIndexOf(".");
    for (const i of [dot + 1, dot + 20, token.length - 1]) {
      expect(verifyQrToken(flipChar(token, i), SECRET)).toEqual({ ok: false, reason: "SIGNATURE" });
    }
  });

  it("rejects a token signed with a different secret", () => {
    expect(verifyQrToken(token, "other-secret")).toEqual({ ok: false, reason: "SIGNATURE" });
    expect(verifyQrToken(signQrToken(CODE, "other-secret"), SECRET)).toEqual({ ok: false, reason: "SIGNATURE" });
  });

  it("rejects a wrong prefix", () => {
    const body = token.slice(QR_PREFIX.length);
    for (const prefix of ["CHALDOD:v2:", "chaldod:v1:", "OTHER:v1:", ""]) {
      expect(verifyQrToken(prefix + body, SECRET)).toEqual({ ok: false, reason: "FORMAT" });
    }
  });

  it.each([
    ["random text", "hello world"],
    ["empty", ""],
    ["a URL", "https://chaldod.example/ticket/CHD-7K3P9Q?t=abc"],
    ["a JSON payload", JSON.stringify({ code: CODE, sig: "x".repeat(43) })],
    ["missing dot", `${QR_PREFIX}CHD-7K3P9Q${"A".repeat(43)}`],
    ["empty signature", `${QR_PREFIX}CHD-7K3P9Q.`],
    ["short signature", `${QR_PREFIX}CHD-7K3P9Q.abc`],
    ["bad code with valid-looking sig", `${QR_PREFIX}CHD-OOOOOO.${"A".repeat(43)}`],
    ["standard base64 chars in sig", `${QR_PREFIX}CHD-7K3P9Q.${"+".repeat(43)}`],
  ])("rejects %s as FORMAT", (_label, raw) => {
    expect(verifyQrToken(raw, SECRET)).toEqual({ ok: false, reason: "FORMAT" });
  });
});

describe("ticketAccessToken / verifyTicketAccessToken", () => {
  const t = ticketAccessToken(CODE, SECRET);

  it("is a 32-char base64url string and deterministic", () => {
    expect(t).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(ticketAccessToken(CODE, SECRET)).toBe(t);
  });

  it("differs from the QR signature domain", () => {
    expect(signQrToken(CODE, SECRET)).not.toContain(t);
  });

  it("verifies the right token", () => {
    expect(verifyTicketAccessToken(CODE, t, SECRET)).toBe(true);
  });

  it("rejects wrong booking code, wrong secret, tampered, truncated and empty tokens", () => {
    expect(verifyTicketAccessToken("CHD-7K3P9R", t, SECRET)).toBe(false);
    expect(verifyTicketAccessToken(CODE, t, "other-secret")).toBe(false);
    expect(verifyTicketAccessToken(CODE, flipChar(t, 5), SECRET)).toBe(false);
    expect(verifyTicketAccessToken(CODE, t.slice(0, 31), SECRET)).toBe(false);
    expect(verifyTicketAccessToken(CODE, "", SECRET)).toBe(false);
  });
});
