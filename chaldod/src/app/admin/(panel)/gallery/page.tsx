import type { Metadata } from "next";
import { asc, desc } from "drizzle-orm";
import { requirePageRole } from "@/lib/auth/session";
import { getDb, schema as s } from "@/lib/db";
import { PageHeader } from "../../_components/page-header";
import { GalleryManager } from "../../_components/gallery-manager";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Gallery" };

export default async function GalleryPage() {
  await requirePageRole("admin");
  const db = await getDb();
  const [images, events] = await Promise.all([
    db.select().from(s.galleryImages).orderBy(asc(s.galleryImages.sortOrder), desc(s.galleryImages.createdAt)),
    db.select({ id: s.events.id, title: s.events.title }).from(s.events).orderBy(desc(s.events.startsAt)),
  ]);
  return (
    <>
      <PageHeader title="Gallery" kicker={`${images.length} photo${images.length === 1 ? "" : "s"} on the home page`} />
      <GalleryManager
        images={images.map((i) => ({ id: i.id, url: i.url, alt: i.alt, caption: i.caption, eventId: i.eventId ?? "", width: i.width, height: i.height }))}
        events={events}
      />
    </>
  );
}
