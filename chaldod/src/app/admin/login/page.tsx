import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { ThemeToggle } from "@/components/theme-toggle";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin sign in", robots: { index: false } };

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const session = await getSession();
  if (session?.role === "admin") redirect("/admin");

  return (
    <main id="main" className="dot-grid grid min-h-dvh place-items-center px-4 py-10">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <span aria-hidden className="grid size-12 place-items-center rounded-full border-[3px] border-ink bg-volt font-display text-2xl text-ink">CD</span>
          <div>
            <p className="font-display text-3xl leading-none">CHAL DOD</p>
            <p className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Admin panel</p>
          </div>
        </div>
        <div className="brutal bg-card p-6 sm:p-8">
          <h1 className="mb-1 flex items-center gap-2 text-5xl">
            Sign in <ShieldCheck aria-hidden className="size-8" />
          </h1>
          <p className="mb-6 text-muted-foreground">Club admins only. Volunteers scanning tickets use <a className="font-semibold underline underline-offset-4" href="/scan/login">/scan</a>.</p>
          <LoginForm next={typeof next === "string" ? next : ""} />
        </div>
      </div>
    </main>
  );
}
