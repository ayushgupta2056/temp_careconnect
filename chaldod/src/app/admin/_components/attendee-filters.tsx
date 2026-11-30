"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/field";

type F = { q: string; eventId: string; categoryId: string; status: string; checkedIn: string };

export function AttendeeFilters({
  value,
  events,
  categories,
  statuses,
}: {
  value: F;
  events: { id: string; title: string }[];
  categories: { id: string; name: string; eventId: string }[];
  statuses: readonly string[];
}) {
  const router = useRouter();
  const [f, setF] = useState(value);
  const go = (next: F) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v && !(k === "status" && v === "confirmed")) p.set(k, v);
    router.push(`/admin/attendees${p.size ? `?${p}` : ""}`);
  };
  const upd = (p: Partial<F>, submit = true) => {
    const next = { ...f, ...p };
    if (p.eventId !== undefined && p.eventId !== f.eventId) next.categoryId = "";
    setF(next);
    if (submit) go(next);
  };
  const cats = categories.filter((c) => !f.eventId || c.eventId === f.eventId);
  const exportQs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
  const active = f.q || f.eventId || f.categoryId || f.checkedIn || f.status !== "confirmed";

  return (
    <form
      role="search"
      aria-label="Filter attendees"
      onSubmit={(e) => {
        e.preventDefault();
        go(f);
      }}
      className="brutal-sm mb-5 grid gap-3 bg-card p-3 sm:grid-cols-2 lg:grid-cols-[2fr_1.4fr_1fr_1fr_1fr_auto]"
    >
      <div className="sm:col-span-2 lg:col-span-1">
        <Label htmlFor="af-q">Search</Label>
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="af-q" type="search" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Name, email, phone, @insta, CHD-…" className="h-11 pl-9" />
        </div>
      </div>
      <div>
        <Label htmlFor="af-event">Event</Label>
        <Select id="af-event" value={f.eventId} onChange={(e) => upd({ eventId: e.target.value })} className="h-11">
          <option value="">All events</option>
          {events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
        </Select>
      </div>
      <div>
        <Label htmlFor="af-cat">Category</Label>
        <Select id="af-cat" value={f.categoryId} onChange={(e) => upd({ categoryId: e.target.value })} className="h-11">
          <option value="">All</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}{!f.eventId ? ` · ${events.find((e) => e.id === c.eventId)?.title ?? ""}` : ""}</option>)}
        </Select>
      </div>
      <div>
        <Label htmlFor="af-status">Booking status</Label>
        <Select id="af-status" value={f.status} onChange={(e) => upd({ status: e.target.value })} className="h-11">
          <option value="all">Any status</option>
          {statuses.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
        </Select>
      </div>
      <div>
        <Label htmlFor="af-ci">Checked in</Label>
        <Select id="af-ci" value={f.checkedIn} onChange={(e) => upd({ checkedIn: e.target.value })} className="h-11">
          <option value="">Either</option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </Select>
      </div>
      <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-1">
        <Button type="submit" size="sm" className="h-11">Search</Button>
        {active && (
          <button type="button" onClick={() => upd({ q: "", eventId: "", categoryId: "", status: "confirmed", checkedIn: "" })} className="inline-flex h-11 items-center gap-1 rounded-md px-2 text-sm font-semibold hover:bg-muted">
            <X className="size-4" aria-hidden /> Reset
          </button>
        )}
        <a href={`/api/admin/export?${exportQs}`} className="ml-auto inline-flex h-11 items-center gap-1.5 rounded-md border-2 border-border bg-card px-3 text-sm font-bold hover:bg-muted lg:ml-0">
          <Download className="size-4" aria-hidden /> CSV
        </a>
      </div>
    </form>
  );
}
