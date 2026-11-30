import { Marquee } from "@/components/brand";
import { Hero } from "@/components/site/hero";
import { About, Faq, InstagramCta, PastRuns, UpcomingRuns } from "@/components/site/sections";
import { listPastEvents, listUpcomingEvents } from "@/lib/services/events";
import { listGallery } from "@/lib/services/gallery";
import { getContent } from "@/lib/services/settings";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [content, upcoming, past, gallery] = await Promise.all([getContent(), listUpcomingEvents(), listPastEvents(8), listGallery(24)]);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "SportsOrganization", name: "Chal Dod", sameAs: ["https://www.instagram.com/chal.dod/"], sport: "Running" },
      ...upcoming.map((e) => ({
        "@type": "SportsEvent",
        name: e.title,
        startDate: e.startsAt.toISOString(),
        endDate: e.endsAt?.toISOString(),
        eventStatus: "https://schema.org/EventScheduled",
        location: { "@type": "Place", name: e.venueName, address: e.venueAddress },
        offers: e.fromPricePaise !== null ? { "@type": "Offer", priceCurrency: "INR", price: (e.fromPricePaise / 100).toFixed(2), availability: e.remaining > 0 ? "https://schema.org/InStock" : "https://schema.org/SoldOut" } : undefined,
      })),
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Hero content={content} upcoming={upcoming} />
      <Marquee items={content.marquee} tone="volt" />
      <Marquee items={content.marquee} tone="ink" reverse className="-mt-[3px]" />
      <UpcomingRuns events={upcoming} />
      <About content={content} />
      <PastRuns events={past} gallery={gallery.map((g) => ({ id: g.id, url: g.url, alt: g.alt, caption: g.caption, width: g.width, height: g.height }))} />
      <InstagramCta content={content} />
      <Faq content={content} />
    </>
  );
}
