import type { Metadata } from "next";
import { asc, desc, eq } from "drizzle-orm";
import { requirePageRole } from "@/lib/auth/session";
import { getDb, schema as s } from "@/lib/db";
import { PageHeader } from "../../_components/page-header";
import { VolunteersManager } from "../../_components/volunteers-manager";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Volunteers" };

export default async function VolunteersPage() {
  await requirePageRole("admin");
  const db = await getDb();
  const [people, events, links] = await Promise.all([
    db.select({ id: s.profiles.id, name: s.profiles.name, email: s.profiles.email, active: s.profiles.active, createdAt: s.profiles.createdAt }).from(s.profiles).where(eq(s.profiles.role, "volunteer")).orderBy(asc(s.profiles.name)),
    db.select({ id: s.events.id, title: s.events.title, status: s.events.status, startsAt: s.events.startsAt }).from(s.events).orderBy(desc(s.events.startsAt)),
    db.select({ profileId: s.volunteerAssignments.profileId, eventId: s.volunteerAssignments.eventId }).from(s.volunteerAssignments),
  ]);
  return (
    <>
      <PageHeader title="Volunteers" kicker="Ticket scanners at /scan/login" />
      <VolunteersManager
        people={people.map((p) => ({ ...p, createdAt: p.createdAt.toISOString(), eventIds: links.filter((l) => l.profileId === p.id).map((l) => l.eventId) }))}
        events={events.map((e) => ({ id: e.id, title: e.title, status: e.status, startsAt: e.startsAt.toISOString() }))}
      />
    </>
  );
}
