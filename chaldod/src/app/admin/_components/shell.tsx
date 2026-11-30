"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  CalendarDays,
  ExternalLink,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  PenSquare,
  Settings,
  ShieldCheck,
  Users,
  UsersRound,
} from "lucide-react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";
import { ADMIN_NAV } from "../_lib/types";

const ICONS = {
  dashboard: LayoutDashboard,
  events: CalendarDays,
  attendees: Users,
  content: PenSquare,
  gallery: ImageIcon,
  volunteers: UsersRound,
  settings: Settings,
  outbox: Mail,
} as const;

function isActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  if (href === "/admin/attendees" && pathname.startsWith("/admin/bookings")) return true;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <ul className="flex flex-col gap-1.5">
      {ADMIN_NAV.map((n) => {
        const Icon = ICONS[n.icon];
        const active = isActive(pathname, n.href);
        return (
          <li key={n.href}>
            <Link
              href={n.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl border-2 px-3 py-2 text-[15px] font-semibold transition",
                active ? "border-ink bg-volt text-ink shadow-brutal-sm" : "border-transparent hover:border-border hover:bg-card",
              )}
            >
              <Icon aria-hidden className="size-[18px] shrink-0" />
              {n.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Wordmark() {
  return (
    <Link href="/admin" className="flex items-center gap-2" aria-label="Chal Dod admin home">
      <span aria-hidden className="grid size-9 place-items-center rounded-full border-[3px] border-ink bg-volt font-display text-lg text-ink">CD</span>
      <span className="leading-none">
        <span className="block font-display text-2xl">CHAL DOD</span>
        <span className="block text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Admin</span>
      </span>
    </Link>
  );
}

function Footer({ name }: { name: string }) {
  return (
    <div className="flex flex-col gap-3 border-t-2 border-border pt-4">
      <div className="flex items-center gap-2 text-sm">
        <ShieldCheck aria-hidden className="size-4 shrink-0" />
        <span className="truncate font-semibold" title={name}>{name || "Admin"}</span>
      </div>
      <div className="flex items-center gap-2">
        <ThemeToggle />
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="press flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border-[3px] border-border bg-card px-3 text-sm font-bold shadow-brutal-sm"
        >
          View site <ExternalLink aria-hidden className="size-4" />
        </a>
      </div>
      <form action="/admin/logout" method="post">
        <button type="submit" className="flex w-full items-center gap-2 rounded-xl border-2 border-transparent px-3 py-2 text-sm font-semibold hover:border-border hover:bg-card">
          <LogOut aria-hidden className="size-4" /> Log out
        </button>
      </form>
    </div>
  );
}

export function AdminShell({ name, banner, children }: { name: string; banner?: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15.5rem_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r-[3px] border-border bg-muted/50 px-4 py-5 lg:flex">
        <Wordmark />
        <nav aria-label="Admin" className="flex-1">
          <NavList />
        </nav>
        <Footer name={name} />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 border-b-[3px] border-border bg-background px-4 lg:hidden">
        <Wordmark />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger
              className="press grid size-11 place-items-center rounded-xl border-[3px] border-ink bg-volt text-ink shadow-brutal-sm"
              aria-label="Open admin menu"
            >
              <Menu className="size-5" aria-hidden />
            </DialogTrigger>
            <DialogContent title="Menu" side="left">
              <nav aria-label="Admin" className="flex h-full flex-col gap-6">
                <div className="flex-1">
                  <NavList onNavigate={() => setOpen(false)} />
                </div>
                <Footer name={name} />
              </nav>
            </DialogContent>
          </Dialog>
        </div>
      </header>

      <div className="min-w-0">
        {banner}
        <main id="main" className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
