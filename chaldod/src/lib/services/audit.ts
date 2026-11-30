import "server-only";
import type { DB, Tx } from "../db";
import { schema as s } from "../db";

export async function audit(
  db: DB | Tx,
  e: { entity: string; entityId: string; action: string; from?: string | null; to?: string | null; actor?: string; meta?: Record<string, unknown> },
) {
  await db.insert(s.auditLog).values({
    entity: e.entity,
    entityId: e.entityId,
    action: e.action,
    fromStatus: e.from ?? null,
    toStatus: e.to ?? null,
    actor: e.actor ?? "system",
    meta: e.meta ?? null,
  });
}
