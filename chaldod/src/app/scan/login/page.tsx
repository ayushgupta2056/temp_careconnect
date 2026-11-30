import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ScanLine } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { getSession } from "@/lib/auth/session";
import { listPinEvents } from "@/lib/scan";
import { formatEventDate, formatEventTime } from "@/lib/utils";
import { ScanLoginForms } from "./login-forms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Volunteer sign in", robots: { index: false, follow: false } };

export default async function ScanLoginPage() {
  const [session, events] = await Promise.all([getSession(), listPinEvents()]);
  const options = events.map((e) => ({ id: e.id, label: `${e.title} · ${formatEventDate(e.startsAt)}, ${formatEventTime(e.startsAt)}` }));
  return (
    <main id="main" className="relative grid min-h-dvh place-items-center px-4 py-10">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <span aria-hidden className="grid size-12 place-items-center rounded-md border-2 border-border bg-ink font-display text-2xl text-paper">CD</span>
          <div>
            <p className="font-display text-3xl leading-none">CHAL DOD</p>
            <p className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Check-in crew</p>
          </div>
        </div>
        <div className="brutal bg-card p-5 sm:p-8">
          <h1 className="mb-1 flex items-center gap-2 text-5xl">
            Scanner <ScanLine aria-hidden className="size-8" />
          </h1>
          <p className="mb-5 text-muted-foreground">Sign in to check runners in at the start line.</p>
          {session && (
            <div className="mb-5 flex flex-col gap-3 rounded-md border-2 border-ink bg-success-bg p-4 text-ink">
              <p className="font-semibold">You&apos;re signed in as {session.name || "a volunteer"}.</p>
              <Button asChild variant="paper" size="sm" className="self-start border-ink bg-white text-ink">
                <Link href="/scan">
                  Open scanner <ArrowRight aria-hidden />
                </Link>
              </Button>
            </div>
          )}
          <ScanLoginForms events={options} />
        </div>
      </div>
    </main>
  );
}
