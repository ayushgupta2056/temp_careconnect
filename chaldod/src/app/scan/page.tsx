import type { Metadata } from "next";
import { ScannerApp } from "@/components/scan/scanner-app";
import { requirePageRole } from "@/lib/auth/session";
import { listScannableEvents } from "@/lib/scan";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Check-in scanner", robots: { index: false, follow: false } };

export default async function ScanPage() {
  const session = await requirePageRole("volunteer");
  const events = await listScannableEvents(session);
  return <ScannerApp events={events} userName={session.name} fixedEvent={!!session.eventId} />;
}
