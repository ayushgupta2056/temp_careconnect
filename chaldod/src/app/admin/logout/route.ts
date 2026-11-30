import { NextResponse } from "next/server";
import { clearSession } from "@/lib/auth/session";
import { sameOrigin } from "../_lib/server";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return new NextResponse("Forbidden", { status: 403 });
  await clearSession();
  return NextResponse.redirect(new URL("/admin/login", req.url), { status: 303 });
}
