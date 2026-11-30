import type { Metadata } from "next";
import Link from "next/link";
import { asc, desc } from "drizzle-orm";
import { ChevronLeft, ChevronRight, Users } from "lucide-react";
import { EmptyState } from "@/components/ui/misc";
import { requirePageRole } from "@/lib/auth/session";
import { getDb, schema as s } from "@/lib/db";
import { cn, formatDateTime } from "@/lib/utils";
import { PageHeader } from "../../_components/page-header";
import { StatusPill } from "../../_components/status";
import { AttendeeFilters } from "../../_components/attendee-filters";
import { BOOKING_STATUSES, PAGE_SIZE, parseAttendeeFilters, queryAttendees } from "../../_lib/attendees";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Attendees" };

export default async function AttendeesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePageRole("admin");
  const f = parseAttendeeFilters(await searchParams);
  const db = await getDb();
  const [events, categories, { rows, total }] = await Promise.all([
    db.select({ id: s.events.id, title: s.events.title }).from(s.events).orderBy(desc(s.events.startsAt)),
    db.select({ id: s.runCategories.id, name: s.runCategories.name, eventId: s.runCategories.eventId }).from(s.runCategories).orderBy(asc(s.runCategories.sortOrder)),
    queryAttendees(f),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (p: number) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...f, page: String(p) })) if (v && !(k === "status" && v === "confirmed") && !(k === "page" && v === "1")) qs.set(k, String(v));
    return `/admin/attendees${qs.size ? `?${qs}` : ""}`;
  };

  return (
    <>
      <PageHeader title="Attendees" kicker={`${total.toLocaleString("en-IN")} ${total === 1 ? "runner" : "runners"}${f.status !== "all" ? ` · ${f.status}` : ""}`} />
      <AttendeeFilters
        value={{ q: f.q, eventId: f.eventId, categoryId: f.categoryId, status: f.status, checkedIn: f.checkedIn }}
        events={events}
        categories={categories}
        statuses={BOOKING_STATUSES}
      />
      {rows.length === 0 ? (
        <EmptyState icon={<Users className="size-7" />} title="No runners found" body="Try a different search or loosen the filters. Status defaults to confirmed bookings." />
      ) : (
        <div className="brutal overflow-hidden bg-card">
          <table className="w-full text-sm">
            <caption className="sr-only">Attendees, page {f.page} of {pages}</caption>
            <thead className="hidden border-b-2 border-border bg-muted text-left text-xs uppercase tracking-wider lg:table-header-group">
              <tr>
                {["Name", "Category", "Age", "Instagram", "Booking", "Lead contact", "Status", "Checked in"].map((h) => (
                  <th key={h} scope="col" className="px-3 py-2.5 font-bold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-border/15">
              {rows.map((r) => (
                <tr key={r.attendeeId} className="grid grid-cols-2 gap-x-3 gap-y-1 px-4 py-3 lg:table-row lg:p-0">
                  <td className="col-span-2 lg:px-3 lg:py-2.5">
                    <span className="font-semibold">{r.fullName}</span>
                    {r.position === 1 && <span className="ml-1.5 text-xs font-bold uppercase text-muted-foreground">Lead</span>}
                    {!f.eventId && <span className="block text-xs text-muted-foreground">{r.eventTitle}</span>}
                  </td>
                  <td className="lg:px-3 lg:py-2.5"><span className="lg:hidden text-muted-foreground">Category: </span>{r.categoryName}</td>
                  <td className="lg:px-3 lg:py-2.5 tabular-nums"><span className="lg:hidden text-muted-foreground">Age: </span>{r.age ?? "—"}</td>
                  <td className="lg:px-3 lg:py-2.5">
                    {r.instagram ? (
                      <a href={`https://www.instagram.com/${encodeURIComponent(r.instagram)}/`} target="_blank" rel="noreferrer" className="underline-offset-4 hover:underline">@{r.instagram}</a>
                    ) : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className="lg:px-3 lg:py-2.5">
                    <Link href={`/admin/bookings/${r.code}`} className="font-mono font-bold underline-offset-4 hover:underline">{r.code}</Link>
                  </td>
                  <td className="col-span-2 min-w-0 lg:px-3 lg:py-2.5">
                    <a href={`mailto:${r.email}`} className="block truncate hover:underline">{r.email}</a>
                    <a href={`tel:${r.phone}`} className="block text-muted-foreground hover:underline">{r.phone}</a>
                  </td>
                  <td className="lg:px-3 lg:py-2.5"><StatusPill status={r.status} /></td>
                  <td className={cn("lg:px-3 lg:py-2.5", !r.checkedInAt && "text-muted-foreground")}>
                    {r.checkedInAt ? <span title={r.checkedInBy ? `by ${r.checkedInBy}` : undefined}>{formatDateTime(r.checkedInAt)}</span> : "Not yet"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-5 flex items-center justify-between gap-3 text-sm">
          {f.page > 1 ? (
            <Link href={pageHref(f.page - 1)} className="inline-flex h-10 items-center gap-1 rounded-md border-2 border-border bg-card px-3 font-semibold hover:bg-muted"><ChevronLeft className="size-4" aria-hidden /> Previous</Link>
          ) : <span />}
          <span className="text-muted-foreground">Page {f.page} of {pages}</span>
          {f.page < pages ? (
            <Link href={pageHref(f.page + 1)} className="inline-flex h-10 items-center gap-1 rounded-md border-2 border-border bg-card px-3 font-semibold hover:bg-muted">Next <ChevronRight className="size-4" aria-hidden /></Link>
          ) : <span />}
        </nav>
      )}
    </>
  );
}
