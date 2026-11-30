"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Eye, Mail, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/misc";
import { cn, formatDateTime } from "@/lib/utils";
import { getOutboxEmail, retryOutboxEmail } from "../_actions/outbox";
import { run } from "../_lib/client";
import { StatusPill } from "./status";

type Row = { id: string; to: string; subject: string; kind: string; status: string; attempts: number; lastError: string | null; createdAt: string; sentAt: string | null; nextAttemptAt: string; bookingCode: string | null };

export function OutboxList({ rows, status, counts }: { rows: Row[]; status: string; counts: Record<string, number> }) {
  const router = useRouter();
  const [view, setView] = useState<{ subject: string; to: string; html: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const tabs = [{ v: "", label: "All", n: total }, ...["queued", "sent", "captured", "failed"].map((v) => ({ v, label: v[0].toUpperCase() + v.slice(1), n: counts[v] ?? 0 }))];

  return (
    <>
      <nav aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link key={t.v} href={t.v ? `/admin/outbox?status=${t.v}` : "/admin/outbox"} aria-current={status === t.v ? "page" : undefined} className={cn("rounded-md border px-3 py-1.5 text-sm font-semibold", status === t.v ? "border-ink bg-volt text-ink" : "border-border hover:bg-muted")}>
            {t.label} <span className="tabular-nums opacity-70">{t.n}</span>
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <EmptyState icon={<Mail className="size-7" />} title="No emails" body="Confirmation emails appear here as soon as bookings are confirmed." />
      ) : (
        <div className="brutal overflow-hidden bg-card">
          <table className="w-full text-sm">
            <caption className="sr-only">Emails</caption>
            <thead className="hidden border-b border-border bg-muted text-left text-xs uppercase tracking-wider lg:table-header-group">
              <tr>
                {["To / subject", "Kind", "Status", "Attempts", "Last error", "Time", ""].map((h) => <th key={h} scope="col" className="px-3 py-2.5 font-bold">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {rows.map((r) => (
                <tr key={r.id} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 px-4 py-3 lg:table-row lg:p-0">
                  <td className="min-w-0 lg:max-w-80 lg:px-3 lg:py-2.5">
                    <p className="truncate font-semibold">{r.to}</p>
                    <p className="truncate text-muted-foreground">{r.subject}</p>
                    {r.bookingCode && <Link href={`/admin/bookings/${r.bookingCode}`} className="font-mono text-xs underline-offset-4 hover:underline">{r.bookingCode}</Link>}
                  </td>
                  <td className="text-right font-mono text-xs lg:px-3 lg:py-2.5 lg:text-left">{r.kind}</td>
                  <td className="lg:px-3 lg:py-2.5"><StatusPill kind="email" status={r.status} /></td>
                  <td className="text-right tabular-nums lg:px-3 lg:py-2.5 lg:text-left"><span className="lg:hidden text-muted-foreground">Attempts </span>{r.attempts}</td>
                  <td className="col-span-2 min-w-0 lg:max-w-64 lg:px-3 lg:py-2.5">
                    {r.lastError ? <p className="line-clamp-2 break-all font-mono text-xs text-danger" title={r.lastError}>{r.lastError}</p> : <span className="hidden text-muted-foreground lg:inline">—</span>}
                  </td>
                  <td className="text-xs text-muted-foreground lg:px-3 lg:py-2.5 lg:whitespace-nowrap">
                    {formatDateTime(r.createdAt)}
                    {r.status === "failed" && <span className="block">next try {formatDateTime(r.nextAttemptAt)}</span>}
                  </td>
                  <td className="lg:px-3 lg:py-2.5">
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="paper"
                        disabled={busy === r.id}
                        onClick={async () => {
                          setBusy(r.id);
                          const res = await getOutboxEmail(r.id).catch(() => null);
                          setBusy(null);
                          if (res?.ok && res.data) setView(res.data);
                        }}
                      >
                        <Eye aria-hidden /> View
                      </Button>
                      {(r.status === "failed" || r.status === "queued") && (
                        <Button size="sm" disabled={busy === r.id} onClick={() => { setBusy(r.id); start(async () => { await run(retryOutboxEmail(r.id)); setBusy(null); router.refresh(); }); }}>
                          <RotateCw aria-hidden /> Retry now
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Dialog open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <DialogContent title={view?.subject ?? "Email"} description={view ? `To ${view.to}` : undefined}>
          {view && <iframe title="Email preview" sandbox="" srcDoc={view.html} className="h-[70dvh] w-full rounded-md border border-border bg-white" />}
        </DialogContent>
      </Dialog>
    </>
  );
}
