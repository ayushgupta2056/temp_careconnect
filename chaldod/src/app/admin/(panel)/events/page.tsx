import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Download, ExternalLink, Pencil, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { requirePageRole } from "@/lib/auth/session";
import { accentClass, cn, formatDateTime } from "@/lib/utils";
import { PageHeader } from "../../_components/page-header";
import { EventStatusSelect } from "../../_components/event-status-select";
import { listAdminEvents } from "../../_lib/events";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Events" };

export default async function AdminEventsPage() {
  await requirePageRole("admin");
  const events = await listAdminEvents();
  return (
    <>
      <PageHeader title="Events">
        <Button asChild size="sm">
          <Link href="/admin/events/new"><Plus aria-hidden /> New event</Link>
        </Button>
      </PageHeader>
      {events.length === 0 ? (
        <EmptyState icon={<CalendarDays className="size-7" />} title="No events yet" body="Create your first run. It starts as a draft so nothing goes live until you publish." action={<Button asChild><Link href="/admin/events/new">Create event</Link></Button>} />
      ) : (
        <div className="brutal overflow-hidden bg-card">
          <table className="w-full text-sm">
            <caption className="sr-only">All events</caption>
            <thead className="hidden border-b-2 border-border bg-muted text-left text-xs uppercase tracking-wider md:table-header-group">
              <tr>
                <th scope="col" className="px-4 py-3 font-bold">Event</th>
                <th scope="col" className="px-4 py-3 font-bold">Date (IST)</th>
                <th scope="col" className="px-4 py-3 font-bold">Sold</th>
                <th scope="col" className="px-4 py-3 font-bold">Status</th>
                <th scope="col" className="px-4 py-3 text-right font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-border/15">
              {events.map((e) => {
                const pct = e.capacity ? Math.min(100, (e.seatsSold / e.capacity) * 100) : 0;
                const past = isPast(e.startsAt);
                return (
                  <tr key={e.id} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 p-4 md:table-row md:p-0">
                    <td className="col-span-2 md:px-4 md:py-3">
                      <div className="flex items-center gap-3">
                        <span aria-hidden className={cn("size-8 shrink-0 rounded-md border-2 border-ink", accentClass(e.accent))} />
                        <div className="min-w-0">
                          <Link href={`/admin/events/${e.id}`} className="block truncate text-base font-bold hover:underline">{e.title}</Link>
                          <span className="block truncate font-mono text-xs text-muted-foreground">/{e.slug} · {e.categoryCount} categor{e.categoryCount === 1 ? "y" : "ies"}</span>
                        </div>
                      </div>
                    </td>
                    <td className="text-muted-foreground md:px-4 md:py-3 md:text-foreground">
                      <span className="md:hidden">When: </span>{formatDateTime(e.startsAt)}{past && <span className="ml-1 text-xs text-muted-foreground">(past)</span>}
                    </td>
                    <td className="md:px-4 md:py-3">
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums font-semibold">{e.seatsSold}/{e.capacity}</span>
                        <span aria-hidden className="hidden h-2.5 w-20 overflow-hidden rounded-sm bg-muted sm:block">
                          <span className="block h-full bg-volt" style={{ width: `${pct}%` }} />
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground">{e.confirmedBookings} confirmed booking{e.confirmedBookings === 1 ? "" : "s"}</span>
                    </td>
                    <td className="md:px-4 md:py-3">
                      <div className="flex items-center gap-2">
                                                <EventStatusSelect id={e.id} status={e.status} title={e.title} />
                      </div>
                    </td>
                    <td className="col-span-2 md:px-4 md:py-3">
                      <div className="flex flex-wrap gap-1.5 md:justify-end">
                        <QuickLink href={`/admin/events/${e.id}`} label="Edit"><Pencil /></QuickLink>
                        <QuickLink href={`/admin/attendees?eventId=${e.id}`} label="Attendees"><Users /></QuickLink>
                        <QuickLink href={`/api/admin/export?eventId=${e.id}&status=confirmed`} label="CSV" plain><Download /></QuickLink>
                        {e.status !== "draft" && <QuickLink href={`/events/${e.slug}`} label="View" plain external><ExternalLink /></QuickLink>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function isPast(d: Date) {
  return d.getTime() < Date.now();
}

function QuickLink({ href, label, children, plain, external }: { href: string; label: string; children: React.ReactNode; plain?: boolean; external?: boolean }) {
  const cls = "inline-flex h-9 items-center gap-1.5 rounded-md border-2 border-border bg-card px-2.5 text-sm font-semibold hover:bg-muted [&_svg]:size-4";
  if (plain) return <a href={href} className={cls} {...(external ? { target: "_blank", rel: "noreferrer" } : {})}>{children}{label}</a>;
  return <Link href={href} className={cls}>{children}{label}</Link>;
}
