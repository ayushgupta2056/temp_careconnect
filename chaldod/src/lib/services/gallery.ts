import "server-only";
import { asc, desc } from "drizzle-orm";
import { getDb, schema as s } from "../db";

export async function listGallery(limit = 24) {
  const db = await getDb();
  return db.select().from(s.galleryImages).orderBy(asc(s.galleryImages.sortOrder), desc(s.galleryImages.createdAt)).limit(limit);
}
