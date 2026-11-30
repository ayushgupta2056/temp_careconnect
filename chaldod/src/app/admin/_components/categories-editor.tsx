"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, EyeOff, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, fieldAria } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { formatINR, paiseToRupeeString } from "@/lib/money";
import { cn } from "@/lib/utils";
import { createCategory, deleteCategory, reorderCategories, setCategoryActive, updateCategory, type CategoryInput } from "../_actions/events";
import { run } from "../_lib/client";

export type AdminCategory = {
  id: string;
  name: string;
  distanceM: number | null;
  description: string;
  pricePaise: number;
  capacity: number;
  seatsHeld: number;
  seatsSold: number;
  active: boolean;
  attendeeCount: number;
};

type Draft = { name: string; price: string; capacity: string; distanceKm: string; description: string; active: boolean };

const toDraft = (c: AdminCategory): Draft => ({
  name: c.name,
  price: paiseToRupeeString(c.pricePaise),
  capacity: String(c.capacity),
  distanceKm: c.distanceM == null ? "" : String(c.distanceM / 1000),
  description: c.description,
  active: c.active,
});
const EMPTY: Draft = { name: "", price: "", capacity: "50", distanceKm: "", description: "", active: true };

function DraftFields({ idp, d, set, errors, minCap }: { idp: string; d: Draft; set: (p: Partial<Draft>) => void; errors: Record<string, string>; minCap?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.2fr_0.8fr_0.8fr_0.8fr]">
      <Field id={`${idp}-name`} label="Name" required error={errors.name}>
        <Input {...fieldAria(`${idp}-name`, errors.name)} value={d.name} maxLength={40} onChange={(e) => set({ name: e.target.value })} placeholder="5K" className="h-11" />
      </Field>
      <Field id={`${idp}-price`} label="Price (₹)" required error={errors.price}>
        <Input {...fieldAria(`${idp}-price`, errors.price)} inputMode="decimal" value={d.price} onChange={(e) => set({ price: e.target.value })} placeholder="399" className="h-11" />
      </Field>
      <Field id={`${idp}-capacity`} label="Capacity" required error={errors.capacity} help={minCap ? `Min ${minCap}` : undefined}>
        <Input {...fieldAria(`${idp}-capacity`, errors.capacity, !!minCap)} type="number" inputMode="numeric" min={minCap ?? 0} value={d.capacity} onChange={(e) => set({ capacity: e.target.value })} className="h-11" />
      </Field>
      <Field id={`${idp}-distance`} label="Distance (km)" error={errors.distanceKm}>
        <Input {...fieldAria(`${idp}-distance`, errors.distanceKm)} inputMode="decimal" value={d.distanceKm} onChange={(e) => set({ distanceKm: e.target.value })} placeholder="5" className="h-11" />
      </Field>
      <Field id={`${idp}-desc`} label="Short description" error={errors.description} className="sm:col-span-2 lg:col-span-4">
        <Input {...fieldAria(`${idp}-desc`, errors.description)} value={d.description} maxLength={200} onChange={(e) => set({ description: e.target.value })} placeholder="The classic. Chase that PB" className="h-11" />
      </Field>
    </div>
  );
}

function CategoryRow({ c, index, total, onMove }: { c: AdminCategory; index: number; total: number; onMove: (d: -1 | 1) => void }) {
  const router = useRouter();
  const [d, setD] = useState(toDraft(c));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(d) !== JSON.stringify(toDraft(c));
  const minCap = c.seatsHeld + c.seatsSold;
  const pct = c.capacity ? Math.min(100, (c.seatsSold / c.capacity) * 100) : 0;
  const switchId = `cat-${c.id}-active`;

  return (
    <li className={cn("brutal-sm bg-card p-4", !c.active && "border-dashed")}>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onMove(-1)} disabled={index === 0} className="grid size-9 place-items-center rounded-lg border-2 border-border disabled:opacity-30" aria-label={`Move ${c.name} up`}>
            <ArrowUp className="size-4" aria-hidden />
          </button>
          <button type="button" onClick={() => onMove(1)} disabled={index === total - 1} className="grid size-9 place-items-center rounded-lg border-2 border-border disabled:opacity-30" aria-label={`Move ${c.name} down`}>
            <ArrowDown className="size-4" aria-hidden />
          </button>
        </div>
        <h3 className="font-display text-3xl leading-none">{c.name}</h3>
        <span className="text-sm font-bold tabular-nums">{formatINR(c.pricePaise)}</span>
        <div className="flex min-w-40 flex-1 items-center gap-2 text-sm">
          <span className="tabular-nums">{c.seatsSold}/{c.capacity} sold{c.seatsHeld ? ` · ${c.seatsHeld} held` : ""}</span>
          <span className="h-2.5 w-full max-w-40 overflow-hidden rounded-full border-2 border-border bg-muted" aria-hidden>
            <span className="block h-full bg-volt" style={{ width: `${pct}%` }} />
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id={switchId}
            checked={c.active}
            onCheckedChange={(on) => start(async () => {
              const r = await run(setCategoryActive(c.id, on));
              if (r.ok) router.refresh();
            })}
            disabled={pending}
          />
          <label htmlFor={switchId} className="text-sm font-bold">{c.active ? "Bookable" : "Inactive"}</label>
        </div>
      </div>
      <DraftFields idp={`cat-${c.id}`} d={d} set={(p) => setD((x) => ({ ...x, ...p }))} errors={errors} minCap={minCap} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {c.attendeeCount > 0 ? `${c.attendeeCount} attendee${c.attendeeCount === 1 ? "" : "s"} booked — can't be deleted, deactivate instead.` : "No attendees yet."}
        </p>
        <div className="flex gap-2">
          {c.attendeeCount > 0 || minCap > 0 ? (
            c.active && (
              <Button type="button" variant="paper" size="sm" disabled={pending} onClick={() => start(async () => { const r = await run(setCategoryActive(c.id, false)); if (r.ok) router.refresh(); })}>
                <EyeOff aria-hidden /> Deactivate
              </Button>
            )
          ) : (
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={pending}
              onClick={() => {
                if (!confirm(`Delete ${c.name}?`)) return;
                start(async () => {
                  const r = await run(deleteCategory(c.id));
                  if (r.ok) router.refresh();
                });
              }}
            >
              <Trash2 aria-hidden /> Delete
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            loading={pending}
            disabled={!dirty}
            onClick={() =>
              start(async () => {
                const r = await run(updateCategory(c.id, d as CategoryInput));
                setErrors(r.ok ? {} : (r.fieldErrors ?? {}));
                if (r.ok) router.refresh();
              })
            }
          >
            {!pending && <Save aria-hidden />} Save
          </Button>
        </div>
      </div>
    </li>
  );
}

export function CategoriesEditor({ eventId, categories, eventCapacity }: { eventId: string; categories: AdminCategory[]; eventCapacity: number }) {
  const router = useRouter();
  const [order, setOrder] = useState(categories.map((c) => c.id));
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [adding, startAdd] = useTransition();
  const [, startMove] = useTransition();

  // keep local order in sync when server data changes (add/delete)
  const ids = categories.map((c) => c.id).join();
  const [lastIds, setLastIds] = useState(ids);
  if (ids !== lastIds) {
    setLastIds(ids);
    setOrder(categories.map((c) => c.id));
  }
  const byId = new Map(categories.map((c) => [c.id, c]));
  const list = order.map((id) => byId.get(id)).filter((c): c is AdminCategory => !!c);
  const sumCap = categories.filter((c) => c.active).reduce((n, c) => n + c.capacity, 0);

  function move(i: number, d: -1 | 1) {
    const next = [...order];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    setOrder(next);
    startMove(async () => {
      const r = await run(reorderCategories(eventId, next));
      if (!r.ok) setOrder(order);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="rounded-lg border-2 border-border bg-card px-3 py-1.5">
          Active categories add up to <strong className="tabular-nums">{sumCap}</strong> seats · event capacity <strong className="tabular-nums">{eventCapacity}</strong>
        </span>
        {sumCap > eventCapacity && <span className="text-muted-foreground">The event capacity caps the total, so categories will sell out together once it&apos;s reached.</span>}
        {sumCap < eventCapacity && categories.length > 0 && <span className="text-muted-foreground">Only {sumCap} seats can actually be sold until categories add up to the event capacity.</span>}
      </div>

      {list.length === 0 ? (
        <p className="brutal-sm bg-card p-4 text-muted-foreground">No run categories yet. Add at least one (e.g. 3K, 5K) so people can book.</p>
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Run categories">
          {list.map((c, i) => (
            <CategoryRow key={c.id} c={c} index={i} total={list.length} onMove={(d) => move(i, d)} />
          ))}
        </ul>
      )}

      <form
        className="brutal-sm border-dashed bg-muted/40 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          startAdd(async () => {
            const r = await run(createCategory(eventId, draft as CategoryInput));
            setErrors(r.ok ? {} : (r.fieldErrors ?? {}));
            if (r.ok) {
              setDraft(EMPTY);
              router.refresh();
            }
          });
        }}
      >
        <h3 className="mb-3 text-2xl">Add a run category</h3>
        <DraftFields idp="cat-new" d={draft} set={(p) => setDraft((x) => ({ ...x, ...p }))} errors={errors} />
        <Button type="submit" size="sm" variant="primary" className="mt-3" loading={adding}>
          {!adding && <Plus aria-hidden />} Add category
        </Button>
      </form>
    </div>
  );
}
