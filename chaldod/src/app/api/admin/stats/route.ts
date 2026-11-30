import { NextResponse } from "next/server";
import { AuthError, requireRole } from "@/lib/auth/session";
import { getDashboardStats } from "@/app/admin/_lib/stats";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireRole("admin");
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
  const stats = await getDashboardStats();
  return NextResponse.json(stats, { headers: { "Cache-Control": "no-store" } });
}
