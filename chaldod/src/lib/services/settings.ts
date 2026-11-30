import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema as s } from "../db";
import { DEFAULT_SETTINGS, settingsSchema, type AppSettings } from "../settings";
import { contentSchema, DEFAULT_CONTENT, type SiteContent } from "../content";

export async function getSettings(): Promise<AppSettings> {
  const db = await getDb();
  const [row] = await db.select().from(s.settings).where(eq(s.settings.id, 1));
  const parsed = settingsSchema.safeParse({ ...DEFAULT_SETTINGS, ...(row?.value ?? {}) });
  return parsed.success ? parsed.data : DEFAULT_SETTINGS;
}

export async function saveSettings(value: AppSettings) {
  const db = await getDb();
  const v = settingsSchema.parse(value);
  await db.insert(s.settings).values({ id: 1, value: v }).onConflictDoUpdate({ target: s.settings.id, set: { value: v, updatedAt: new Date() } });
}

export async function getContent(): Promise<SiteContent> {
  const db = await getDb();
  const [row] = await db.select().from(s.siteContent).where(eq(s.siteContent.key, "landing"));
  const parsed = contentSchema.safeParse({ ...DEFAULT_CONTENT, ...((row?.value as object) ?? {}) });
  return parsed.success ? parsed.data : DEFAULT_CONTENT;
}

export async function saveContent(value: SiteContent) {
  const db = await getDb();
  const v = contentSchema.parse(value);
  await db
    .insert(s.siteContent)
    .values({ key: "landing", value: v })
    .onConflictDoUpdate({ target: s.siteContent.key, set: { value: v, updatedAt: new Date() } });
}
