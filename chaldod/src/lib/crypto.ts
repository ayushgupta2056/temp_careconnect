import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export function hmacHex(secret: string, data: string): string {
  return createHmac("sha256", secret).update(data).digest("hex");
}

export function hmacBase64Url(secret: string, data: string): string {
  return createHmac("sha256", secret).update(data).digest("base64url");
}

/** Constant-time string comparison (length leak only). */
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) {
    // still burn a comparison so timing doesn't depend on where strings differ
    timingSafeEqual(ab, ab);
    return false;
  }
  return timingSafeEqual(ab, bb);
}

/** Unambiguous alphabet: no 0/O, 1/I/L. 31 chars → 31^6 ≈ 887M codes. */
export const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function randomCode(length: number, alphabet = CODE_ALPHABET): string {
  let out = "";
  for (let i = 0; i < length; i++) out += alphabet[randomInt(alphabet.length)];
  return out;
}

export function generateBookingCode(): string {
  return `CHD-${randomCode(6)}`;
}

export const BOOKING_CODE_RE = new RegExp(`^CHD-[${CODE_ALPHABET}]{6}$`);

/** Normalise user-typed codes: lowercase, spaces, O→0 confusions are not in alphabet. */
export function normaliseBookingCode(input: string): string {
  const s = input.trim().toUpperCase().replace(/\s+/g, "");
  return s.startsWith("CHD-") ? s : s.startsWith("CHD") ? `CHD-${s.slice(3)}` : `CHD-${s}`;
}
