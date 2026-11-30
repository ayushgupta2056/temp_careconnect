import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, ExternalLink, Users } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { requirePageRole } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/utils";
import { PageHeader } from "../../../_components/page-header";
import { EventEditor } from "../../../_components/event-editor";
import { StatusPill } from "../../../_components/status";
import { eventToForm, getAdminEvent } from "../../../_lib/events";
import { and, asc, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Edit event" };

export default async function EditEventPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  await requirePageRole("admin");
  const { id } = await params;
  const { tab } = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const data = await getAdminEvent(id);
  if (!data) notFound();
  const e = data.event;
  const db = await getDb();
  const namedPins = (await db.select({ id: s.scannerPins.id, name: s.scannerPins.name, createdAt: s.scannerPins.createdAt }).from(s.scannerPins).where(and(eq(s.scannerPins.eventId, e.id), eq(s.scannerPins.active, true))).orderBy(asc(s.scannerPins.createdAt))).map((p) => ({ ...p, createdAt: p.createdAt.toISOString() }));
  return (
    <>
      <PageHeader
        kicker={<Link href="/admin/events" className="inline-flex items-center gap-1 hover:underline"><ArrowLeft className="size-4" aria-hidden /> Events</Link>}
        title={e.title}
      >
        <Button asChild variant="paper" size="sm"><Link href={`/admin/attendees?eventId=${e.id}`}><Users aria-hidden /> Attendees</Link></Button>
        <Button asChild variant="paper" size="sm"><a href={`/api/admin/export?eventId=${e.id}&status=confirmed`}><Download aria-hidden /> CSV</a></Button>
        {e.status !== "draft" && <Button asChild variant="paper" size="sm"><a href={`/events/${e.slug}`} target="_blank" rel="noreferrer"><ExternalLink aria-hidden /> Public page</a></Button>}
      </PageHeader>
      <div className="-mt-3 mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
        <StatusPill kind="event" status={e.status} />
        <span>{formatDateTime(e.startsAt)} IST</span>
        <span className="tabular-nums">{e.seatsSold}/{e.capacity} sold{e.seatsHeld ? ` · ${e.seatsHeld} on hold` : ""}</span>
        <span>{data.bookings} booking{data.bookings === 1 ? "" : "s"}</span>
      </div>
      <EventEditor
        eventId={e.id}
        initialTab={tab}
        details={eventToForm(e)}
        seats={{ held: e.seatsHeld, sold: e.seatsSold }}
        bookings={data.bookings}
        categories={data.categories}
        formVersion={e.formVersion}
        versions={data.versions}
        volunteers={data.volunteers}
        assigned={data.assigned}
        pinSet={!!e.scannerPinHash}
        namedPins={namedPins}
      />
    </>
  );
}
