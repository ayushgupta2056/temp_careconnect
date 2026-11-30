import { inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { AuthError, requireRole } from "@/lib/auth/session";
import { getDb, schema as s } from "@/lib/db";
import { paiseToRupeeString } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { parseAttendeeFilters, queryAttendees } from "@/app/admin/_lib/attendees";
import { csvCell } from "@/app/admin/_lib/csv";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await requireRole("admin");
  } catch (e) {
    if (e instanceof AuthError) return new NextResponse(e.message, { status: e.status });
    throw e;
  }
  const url = new URL(req.url);
  const f = parseAttendeeFilters(Object.fromEntries(url.searchParams));
  const { rows } = await queryAttendees(f, { all: true });

  // Human labels for custom answers, from every form version of the events in the export.
  const eventIds = [...new Set(rows.map((r) => r.eventId))];
  const db = await getDb();
  const forms = eventIds.length ? await db.select().from(s.eventFormSchemas).where(inArray(s.eventFormSchemas.eventId, eventIds)) : [];
  const labels = new Map<string, string>();
  for (const form of forms.sort((a, b) => a.version - b.version)) for (const fld of form.fields) labels.set(fld.key, fld.label);

  const answerKeys: string[] = [];
  for (const r of rows) for (const k of Object.keys(r.answers ?? {})) if (!answerKeys.includes(k)) answerKeys.push(k);

  const header = [
    "Booking code",
    "Booking status",
    "Event",
    "Run category",
    "Runner #",
    "Full name",
    "Age",
    "Instagram",
    "Lead email",
    "Lead phone",
    "Booking total (INR)",
    "Booked at (IST)",
    "Checked in at (IST)",
    "Checked in by",
    ...answerKeys.map((k) => labels.get(k) ?? k),
  ];
  const lines = [header.map(csvCell).join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.code,
        r.status,
        r.eventTitle,
        r.categoryName,
        r.position,
        r.fullName,
        r.age ?? "",
        r.instagram ? `@${r.instagram}` : "",
        r.email,
        r.phone,
        paiseToRupeeString(r.totalPaise),
        formatDateTime(r.bookedAt),
        r.checkedInAt ? formatDateTime(r.checkedInAt) : "",
        r.checkedInBy ?? "",
        ...answerKeys.map((k) => {
          const v = (r.answers ?? {})[k];
          return typeof v === "boolean" ? (v ? "Yes" : "No") : v;
        }),
      ]
        .map(csvCell)
        .join(","),
    );
  }

  const slug = f.eventId ? (rows[0]?.eventTitle ?? "event").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") : "all-events";
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(`﻿${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="chaldod-${slug}-${f.status}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
