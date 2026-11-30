import { NextResponse, type NextRequest } from "next/server";
import { clearSession } from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  await clearSession();
  const url = req.nextUrl.clone();
  url.pathname = "/scan/login";
  url.search = "";
  return NextResponse.redirect(url, 303);
}
