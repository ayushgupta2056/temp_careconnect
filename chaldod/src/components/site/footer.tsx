import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { InstagramIcon, Logo, Marquee } from "@/components/brand";
import type { SiteContent } from "@/lib/content";

export function SiteFooter({ content }: { content: SiteContent }) {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-24 bg-ink text-paper">
      <Marquee items={["See you at the start line", "Chal દોડ", "@chal.dod", "Vadodara"]} tone="volt" />
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="[&_a]:text-paper">
            <Logo size={44} />
          </div>
          <p className="mt-4 max-w-sm text-paper/75">Vadodara&apos;s social run club. Every pace welcome. Show up, run your run, stay for the party.</p>
          <a
            href={content.instagram.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex items-center gap-2 rounded-md border border-white/25 px-4 py-2 font-display text-2xl tracking-[0.06em] text-paper transition hover:border-paper hover:bg-white/10"
          >
            <InstagramIcon className="size-6" /> {content.instagram.handle}
          </a>
        </div>
        <div>
          <h2 className="font-display text-xl tracking-[0.25em] text-paper/60">Explore</h2>
          <ul className="mt-4 space-y-2 text-paper/90">
            <li><Link className="underline-offset-4 hover:underline" href="/#runs">Upcoming runs</Link></li>
            <li><Link className="underline-offset-4 hover:underline" href="/my-booking">Find my booking</Link></li>
            <li><Link className="underline-offset-4 hover:underline" href="/#faq">FAQ</Link></li>
            <li><Link className="underline-offset-4 hover:underline" href="/terms">Terms</Link></li>
            <li><Link className="underline-offset-4 hover:underline" href="/privacy">Privacy</Link></li>
            <li><Link className="underline-offset-4 hover:underline" href="/refunds">Refund policy</Link></li>
            <li><Link className="underline-offset-4 hover:underline" href="/contact">Contact</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="font-display text-xl tracking-[0.25em] text-paper/60">Say hi</h2>
          <ul className="mt-4 space-y-3 text-paper/90">
            {content.contact.email && (
              <li className="flex items-center gap-2"><Mail className="size-5 shrink-0" aria-hidden /><a className="break-all hover:underline" href={`mailto:${content.contact.email}`}>{content.contact.email}</a></li>
            )}
            {content.contact.phone && (
              <li className="flex items-center gap-2"><Phone className="size-5 shrink-0" aria-hidden /><a className="hover:underline" href={`tel:${content.contact.phone.replace(/\s/g, "")}`}>{content.contact.phone}</a></li>
            )}
            {content.contact.city && (
              <li className="flex items-center gap-2"><MapPin className="size-5 shrink-0" aria-hidden />{content.contact.city}</li>
            )}
          </ul>
        </div>
      </div>
      <div className="border-t border-paper/20">
        <p className="mx-auto w-full max-w-6xl px-4 py-5 text-sm text-paper/70 sm:px-6">© {year} Chal Dod (@chal.dod). Payments secured by Razorpay.</p>
      </div>
    </footer>
  );
}
