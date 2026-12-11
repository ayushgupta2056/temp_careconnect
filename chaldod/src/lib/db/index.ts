import "server-only";
import path from "node:path";
import { mkdirSync } from "node:fs";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import { migrate as migratePg } from "drizzle-orm/postgres-js/migrator";
import * as schema from "./schema";
import { env } from "../env";

/**
 * One Drizzle API, two drivers:
 *  - DATABASE_URL set → postgres-js (Render Postgres, Supabase pooler, any Postgres 14+)
 *  - unset            → PGlite (real Postgres compiled to WASM) stored in PGLITE_DIR;
 *                       "memory://" for throwaway test runs.
 */
export type DB = PgliteDatabase<typeof schema>;

type Holder = { ready: Promise<DB> };
const g = globalThis as unknown as { __chaldodDb?: Holder };

const MIGRATIONS = path.join(process.cwd(), "supabase/migrations");

async function create(): Promise<DB> {
  if (env.databaseUrl) {
    const postgres = (await import("postgres")).default;
    const client = postgres(env.databaseUrl, {
      max: Number(process.env.DB_POOL_MAX ?? 5),
      onnotice: () => {}, // silence harmless "already exists, skipping" notices
      prepare: !/pooler\.supabase|:6543/.test(env.databaseUrl), // transaction pooler can't prepare
      // Render internal URLs and Supabase poolers differ in SSL support: try TLS, fall back. DB_SSL=require to force.
      ssl: /localhost|127\.0\.0\.1/.test(env.databaseUrl) ? false : process.env.DB_SSL === "require" ? "require" : "prefer",
    });
    const db = drizzlePg(client, { schema }) as unknown as DB;
    await migratePg(drizzlePg(client), { migrationsFolder: MIGRATIONS });
    const { bootstrap } = await import("./bootstrap");
    await bootstrap(db);
    return db;
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PGlite } = require("@electric-sql/pglite") as typeof import("@electric-sql/pglite");
  const dir = env.pgliteDir;
  if (!dir.startsWith("memory://")) mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  const db = drizzlePglite(client, { schema });
  await migratePglite(db, { migrationsFolder: MIGRATIONS });
  const { bootstrap } = await import("./bootstrap");
  await bootstrap(db);
  return db;
}

/** Always await this before querying: runs migrations + first-run bootstrap exactly once. */
export async function getDb(): Promise<DB> {
  if (!g.__chaldodDb) {
    const ready = create();
    g.__chaldodDb = { ready };
    ready.catch(() => { g.__chaldodDb = undefined; }); // allow retry after a failed boot
  }
  return g.__chaldodDb.ready;
}

export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
export { schema };
