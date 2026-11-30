import Link from "next/link";
import { Logo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { MobileMenu } from "./mobile-menu";

export const NAV = [
  { href: "/#runs", label: "Runs" },
  { href: "/#about", label: "About" },
  { href: "/#gallery", label: "Gallery" },
  { href: "/#faq", label: "FAQ" },
  { href: "/my-booking", label: "My booking" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-ink/70 text-paper backdrop-blur-xl supports-[backdrop-filter]:bg-ink/55">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 md:h-20">
        <Logo size={40} />
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="relative rounded-md px-3 py-2 font-display text-lg tracking-[0.12em] text-paper/80 transition hover:text-paper after:absolute after:inset-x-3 after:bottom-1 after:h-px after:origin-left after:scale-x-0 after:bg-volt after:transition hover:after:scale-x-100">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link href="/#runs">Book a run</Link>
          </Button>
          <MobileMenu items={NAV} />
        </div>
      </div>
    </header>
  );
}
