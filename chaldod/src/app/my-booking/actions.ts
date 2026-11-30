"use server";

import { and, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, schema as s } from "@/lib/db";
import { BOOKING_CODE_RE, normaliseBookingCode } from "@/lib/crypto";
import { limitByIp } from "@/lib/rate-limit";
import { ticketLinks } from "@/lib/tickets";

export type LookupState = {
  error?: string;
  fieldErrors?: { email?: string; code?: string };
  values?: { email: string; code: string };
};

const NOT_FOUND = "We couldn't find a booking with those details. Check the booking ID in your confirmation email and use the same email you booked with.";

const input = z.object({
  email: z.string().trim().min(1, "Enter the email you booked with").max(200).email("That doesn't look like an email address"),
  code: z.string().trim().min(1, "Enter your booking ID").max(40),
});

export async function lookupBooking(_prev: LookupState, form: FormData): Promise<LookupState> {
  const values = { email: String(form.get("email") ?? ""), code: String(form.get("code") ?? "") };
  const parsed = input.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: LookupState["fieldErrors"] = {};
    for (const i of parsed.error.issues) {
      const k = i.path[0] as "email" | "code";
      fieldErrors[k] ??= i.message;
    }
    return { fieldErrors, values };
  }

  const rl = await limitByIp("lookup", 10, 10 * 60_000);
  if (!rl.ok) return { error: `Too many attempts. Please try again in ${Math.max(1, Math.ceil(rl.retryAfterS / 60))} min.`, values };

  const code = normaliseBookingCode(parsed.data.code);
  if (!BOOKING_CODE_RE.test(code)) return { error: NOT_FOUND, values };

  const db = await getDb();
  const [b] = await db
    .select({ code: s.bookings.code })
    .from(s.bookings)
    .where(and(eq(s.bookings.code, code), sql`lower(${s.bookings.contactEmail}) = ${parsed.data.email.toLowerCase()}`))
    .limit(1);
  if (!b) return { error: NOT_FOUND, values };

  redirect(ticketLinks(b.code, "").page);
}
