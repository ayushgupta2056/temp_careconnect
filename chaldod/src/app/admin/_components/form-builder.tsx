"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AlertCircle, ChevronDown, EyeOff, GripVertical, History, Lock, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Label, Select, Textarea, fieldAria } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { FIELD_TYPE_LABELS, FIELD_TYPES, optionsFor, TSHIRT_SIZES, type FieldType, type FormField } from "@/lib/form-schema";
import { cn, formatDateTime } from "@/lib/utils";
import { saveFormSchema } from "../_actions/events";
import { run } from "../_lib/client";
import { HAS_MINMAX, HAS_OPTIONS, HAS_PATTERN, HAS_PLACEHOLDER, LOCKED_KEYS, validateFormFields } from "../_lib/form-rules";
import { keyify } from "../_lib/time";

type Item = { uid: string; f: FormField };
export type FormVersion = { version: number; createdAt: string; fields: FormField[]; bookings: number };

let uidSeq = 0;
/** Only called from event handlers (client), never during render, so SSR ids stay deterministic. */
const newUid = () => `n${++uidSeq}-${Date.now().toString(36)}`;
const toItems = (fields: FormField[], prefix = "i"): Item[] => fields.map((f, i) => ({ uid: `${prefix}${i}`, f: { ...f } }));
const isLocked = (f: FormField) => f.builtin && (LOCKED_KEYS as readonly string[]).includes(f.key);

function uniqueKey(base: string, taken: Set<string>) {
  let k = keyify(base || "field");
  if (["full_name", "age", "instagram", "run_category"].includes(k)) k = `${k}_2`;
  let n = 2;
  const root = k;
  while (taken.has(k)) k = `${root.slice(0, 38)}_${n++}`;
  return k;
}

/* ─────────────── sortable row ─────────────── */

function FieldRow({
  item,
  open,
  onToggle,
  onChange,
  onRemove,
  error,
  keyTouched,
  onKeyTouched,
  allKeys,
}: {
  item: Item;
  open: boolean;
  onToggle: () => void;
  onChange: (f: FormField) => void;
  onRemove: () => void;
  error?: string;
  keyTouched: boolean;
  onKeyTouched: () => void;
  allKeys: Set<string>;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.uid });
  const f = item.f;
  const idp = `fb-${item.uid}`;
  const locked = isLocked(f);
  const set = (p: Partial<FormField>) => onChange({ ...f, ...p });
  const num = (v: string) => (v.trim() === "" ? undefined : Number.isFinite(Number(v)) ? Number(v) : f.min);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("rounded-xl border-[3px] border-border bg-card", isDragging && "relative z-10 shadow-brutal-lg", f.hidden && "border-dashed opacity-75", error && "border-danger")}
    >
      <div className="flex items-center gap-2 p-2">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Reorder ${f.label}. Press space to pick up, arrow keys to move, space to drop.`}
          className="grid size-10 shrink-0 cursor-grab touch-none place-items-center rounded-lg hover:bg-muted active:cursor-grabbing"
        >
          <GripVertical className="size-5" aria-hidden />
        </button>
        <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={`${idp}-panel`} className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1 py-1.5 text-left">
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">
              {f.label || "Untitled field"}
              {f.required && !f.hidden && <span className="text-danger" aria-label="required"> *</span>}
            </span>
            <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span className="font-mono">{f.key}</span>· {FIELD_TYPE_LABELS[f.type]}
              {f.builtin && (
                <span className="inline-flex items-center gap-0.5 rounded border border-border px-1 font-bold uppercase">
                  <Lock className="size-3" aria-hidden /> built-in
                </span>
              )}
              {f.hidden && (
                <span className="inline-flex items-center gap-0.5 rounded border border-border px-1 font-bold uppercase">
                  <EyeOff className="size-3" aria-hidden /> hidden
                </span>
              )}
            </span>
          </span>
          {error && <AlertCircle className="size-5 shrink-0 text-danger" aria-label="Has an error" />}
          <ChevronDown className={cn("size-5 shrink-0 transition-transform", open && "rotate-180")} aria-hidden />
        </button>
      </div>

      {open && (
        <div id={`${idp}-panel`} className="flex flex-col gap-3 border-t-2 border-border/30 p-3">
          {error && (
            <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm font-semibold text-ink">
              {error}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id={`${idp}-label`} label="Label" required>
              <Input
                {...fieldAria(`${idp}-label`)}
                className="h-11"
                value={f.label}
                maxLength={80}
                onChange={(e) => {
                  const label = e.target.value;
                  if (!f.builtin && !keyTouched) {
                    const others = new Set(allKeys);
                    others.delete(f.key);
                    set({ label, key: uniqueKey(label, others) });
                  } else set({ label });
                }}
              />
            </Field>
            {f.builtin ? (
              <div>
                <Label>Key</Label>
                <p className="flex h-11 items-center rounded-xl border-2 border-dashed border-border px-3 font-mono text-sm">{f.key}</p>
              </div>
            ) : (
              <Field id={`${idp}-key`} label="Key" required help="Used in CSV exports. Auto-generated from the label.">
                <Input
                  {...fieldAria(`${idp}-key`, undefined, true)}
                  className="h-11 font-mono text-sm"
                  value={f.key}
                  maxLength={41}
                  onChange={(e) => {
                    onKeyTouched();
                    set({ key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_") });
                  }}
                />
              </Field>
            )}
          </div>

          {!f.builtin && (
            <Field id={`${idp}-type`} label="Type" required>
              <Select
                {...fieldAria(`${idp}-type`)}
                value={f.type}
                className="h-11"
                onChange={(e) => {
                  const type = e.target.value as FieldType;
                  const next: FormField = { ...f, type };
                  if (!HAS_OPTIONS.includes(type)) delete next.options;
                  else if (type === "tshirt" && !next.options?.length) next.options = [...TSHIRT_SIZES];
                  if (!HAS_MINMAX.includes(type)) {
                    delete next.min;
                    delete next.max;
                  }
                  if (!HAS_PATTERN.includes(type)) {
                    delete next.pattern;
                    delete next.patternMessage;
                  }
                  if (!HAS_PLACEHOLDER.includes(type)) delete next.placeholder;
                  onChange(next);
                }}
              >
                {FIELD_TYPES.map((t) => (
                  <option key={t} value={t}>{FIELD_TYPE_LABELS[t]}</option>
                ))}
              </Select>
            </Field>
          )}

          <div className="flex flex-wrap gap-x-6 gap-y-3">
            <div className="flex items-center gap-2">
              <Switch id={`${idp}-req`} checked={f.required} disabled={locked || f.hidden} onCheckedChange={(v) => set({ required: v })} />
              <label htmlFor={`${idp}-req`} className="text-sm font-bold">Required</label>
            </div>
            {f.builtin && (
              <div className="flex items-center gap-2">
                <Switch id={`${idp}-hidden`} checked={f.hidden} disabled={locked} onCheckedChange={(v) => set({ hidden: v, required: v ? false : f.required })} />
                <label htmlFor={`${idp}-hidden`} className="text-sm font-bold">Hidden</label>
              </div>
            )}
            {locked && <p className="text-xs text-muted-foreground">{f.label} is always shown and required.</p>}
          </div>

          {HAS_PLACEHOLDER.includes(f.type) && (
            <Field id={`${idp}-ph`} label="Placeholder">
              <Input {...fieldAria(`${idp}-ph`)} className="h-11" value={f.placeholder ?? ""} maxLength={120} onChange={(e) => set({ placeholder: e.target.value })} />
            </Field>
          )}
          <Field id={`${idp}-help`} label="Help text">
            <Input {...fieldAria(`${idp}-help`)} className="h-11" value={f.help ?? ""} maxLength={200} onChange={(e) => set({ help: e.target.value })} />
          </Field>

          {HAS_OPTIONS.includes(f.type) && f.key !== "run_category" && (
            <Field id={`${idp}-opts`} label="Options" required={f.type !== "tshirt"} help={f.type === "tshirt" ? `One per line. Empty = ${TSHIRT_SIZES.join(", ")}` : "One option per line."}>
              <Textarea
                {...fieldAria(`${idp}-opts`, undefined, true)}
                rows={4}
                className="min-h-24 text-sm"
                value={(f.options ?? []).join("\n")}
                onChange={(e) => set({ options: e.target.value.split("\n").map((x) => x.slice(0, 60)).slice(0, 40) })}
              />
            </Field>
          )}
          {f.key === "run_category" && <p className="text-sm text-muted-foreground">Options come from this event&apos;s active run categories.</p>}

          {HAS_MINMAX.includes(f.type) && (
            <div className="grid grid-cols-2 gap-3">
              <Field id={`${idp}-min`} label={f.type === "number" ? "Min value" : "Min length"}>
                <Input {...fieldAria(`${idp}-min`)} className="h-11" type="number" value={f.min ?? ""} onChange={(e) => set({ min: num(e.target.value) })} />
              </Field>
              <Field id={`${idp}-max`} label={f.type === "number" ? "Max value" : "Max length"}>
                <Input {...fieldAria(`${idp}-max`)} className="h-11" type="number" value={f.max ?? ""} onChange={(e) => set({ max: num(e.target.value) })} />
              </Field>
            </div>
          )}

          {HAS_PATTERN.includes(f.type) && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id={`${idp}-pat`} label="Regex pattern" help="Advanced. e.g. ^[A-Z]{2}\d{4}$">
                <Input {...fieldAria(`${idp}-pat`, undefined, true)} className="h-11 font-mono text-sm" value={f.pattern ?? ""} maxLength={200} onChange={(e) => set({ pattern: e.target.value })} />
              </Field>
              <Field id={`${idp}-patmsg`} label="Message if it doesn't match">
                <Input {...fieldAria(`${idp}-patmsg`)} className="h-11" value={f.patternMessage ?? ""} maxLength={120} onChange={(e) => set({ patternMessage: e.target.value })} />
              </Field>
            </div>
          )}

          {!f.builtin && (
            <Button type="button" variant="danger" size="sm" className="w-fit" onClick={onRemove}>
              <Trash2 aria-hidden /> Remove field
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

/* ─────────────── preview ─────────────── */

function Preview({ fields, categories }: { fields: FormField[]; categories: { id: string; name: string }[] }) {
  const pid = useId();
  return (
    <div className="flex flex-col gap-4">
      {fields
        .filter((f) => !f.hidden)
        .map((f, i) => {
          const id = `${pid}-${i}`;
          const opts = f.key === "run_category" ? categories.map((c) => c.name) : optionsFor(f);
          if (f.type === "checkbox")
            return (
              <label key={id} className="flex items-start gap-3 text-[15px]">
                <input type="checkbox" className="mt-1 size-5 accent-[var(--volt)]" />
                <span>
                  <span className="font-semibold">{f.label}</span>
                  {f.required && <span className="text-danger"> *</span>}
                  {f.help && <span className="block text-sm text-muted-foreground">{f.help}</span>}
                </span>
              </label>
            );
          return (
            <Field key={id} id={id} label={f.label || "Untitled"} required={f.required} help={f.help}>
              {f.type === "long_text" ? (
                <Textarea id={id} placeholder={f.placeholder} rows={3} className="min-h-20" />
              ) : f.type === "dropdown" || f.type === "tshirt" ? (
                <Select id={id} defaultValue="">
                  <option value="" disabled>Choose…</option>
                  {opts.map((o) => <option key={o}>{o}</option>)}
                </Select>
              ) : f.type === "radio" ? (
                <div role="radiogroup" id={id} aria-label={f.label} className="flex flex-wrap gap-2">
                  {opts.map((o) => (
                    <label key={o} className="flex items-center gap-2 rounded-xl border-2 border-border bg-card px-3 py-2 text-sm font-semibold">
                      <input type="radio" name={id} className="accent-[var(--volt)]" /> {o}
                    </label>
                  ))}
                  {opts.length === 0 && <span className="text-sm text-muted-foreground">Add options to see them here.</span>}
                </div>
              ) : (
                <Input
                  id={id}
                  type={f.type === "number" ? "number" : f.type === "email" ? "email" : f.type === "phone" ? "tel" : f.type === "date" ? "date" : "text"}
                  placeholder={f.placeholder}
                  min={f.type === "number" ? f.min : undefined}
                  max={f.type === "number" ? f.max : undefined}
                />
              )}
            </Field>
          );
        })}
    </div>
  );
}

/* ─────────────── builder ─────────────── */

export function FormBuilder({
  eventId,
  currentVersion,
  versions,
  categories,
}: {
  eventId: string;
  currentVersion: number;
  versions: FormVersion[];
  categories: { id: string; name: string }[];
}) {
  const router = useRouter();
  const current = versions.find((v) => v.version === currentVersion)?.fields ?? versions[0]?.fields ?? [];
  const [items, setItems] = useState<Item[]>(() => toItems(current));
  const [baseline, setBaseline] = useState(() => JSON.stringify(current));
  const [openUid, setOpenUid] = useState<string | null>(null);
  const [touchedKeys, setTouchedKeys] = useState<Set<string>>(new Set());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [newType, setNewType] = useState<FieldType>("short_text");
  const [saving, startSave] = useTransition();

  const fields = items.map((i) => i.f);
  const dirty = JSON.stringify(fields) !== baseline;
  const allKeys = new Set(fields.map((f) => f.key));
  const labelOf = (uid: string | number) => items.find((i) => i.uid === uid)?.f.label ?? "field";

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${labelOf(active.id)}.`,
    onDragOver: ({ active, over }) => (over ? `${labelOf(active.id)} is over position ${items.findIndex((i) => i.uid === over.id) + 1} of ${items.length}.` : undefined),
    onDragEnd: ({ active, over }) => (over ? `${labelOf(active.id)} dropped at position ${items.findIndex((i) => i.uid === over.id) + 1} of ${items.length}.` : `${labelOf(active.id)} dropped.`),
    onDragCancel: ({ active }) => `Reordering cancelled. ${labelOf(active.id)} returned.`,
  };

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    setItems((prev) => arrayMove(prev, prev.findIndex((i) => i.uid === active.id), prev.findIndex((i) => i.uid === over.id)));
  }

  function addField() {
    if (items.length >= 40) return toast.error("A form can have at most 40 fields.");
    const label = `New ${FIELD_TYPE_LABELS[newType].toLowerCase()}`;
    const f: FormField = { key: uniqueKey(label, allKeys), label, type: newType, builtin: false, required: false, hidden: false };
    if (newType === "tshirt") f.options = [...TSHIRT_SIZES];
    if (newType === "dropdown" || newType === "radio") f.options = ["Option 1", "Option 2"];
    const item = { uid: newUid(), f };
    setItems((p) => [...p, item]);
    setOpenUid(item.uid);
  }

  function loadVersion(v: FormVersion) {
    if (dirty && !confirm("Discard your unsaved changes and load this version?")) return;
    setItems(toItems(v.fields, `v${v.version}-${Date.now().toString(36)}-`));
    setErrors({});
    toast.message(`Loaded version ${v.version} into the editor. Save to make it live as a new version.`);
  }

  function save() {
    const { errors: local } = validateFormFields(fields);
    if (Object.keys(local).length) {
      setErrors(local);
      const bad = items.find((i) => local[i.f.key]);
      if (bad) setOpenUid(bad.uid);
      toast.error(Object.values(local)[0]);
      return;
    }
    startSave(async () => {
      const r = await run(saveFormSchema(eventId, fields));
      if (!r.ok) {
        setErrors(r.fieldErrors ?? {});
        return;
      }
      setErrors({});
      setBaseline(JSON.stringify(fields));
      router.refresh();
    });
  }

  const keyErr = (f: FormField) => errors[f.key];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">
          Live form: <strong className="text-foreground">version {currentVersion}</strong>. Saving creates a new version; existing bookings keep the version they were made with. Drag the handle (or focus it and use space + arrow keys) to reorder.
        </p>
        <Button type="button" onClick={save} loading={saving} disabled={!dirty} size="sm">
          {!saving && <Save aria-hidden />} Save as v{Math.max(0, ...versions.map((v) => v.version)) + 1}
        </Button>
      </div>
      {errors._ && <p role="alert" className="rounded-xl border-2 border-border bg-danger-bg px-3 py-2 text-sm font-semibold text-ink">{errors._}</p>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="flex min-w-0 flex-col gap-3">
          <DndContext id="form-builder-dnd" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd} accessibility={{ announcements }}>
            <SortableContext items={items.map((i) => i.uid)} strategy={verticalListSortingStrategy}>
              <ul className="flex flex-col gap-2" aria-label="Form fields">
                {items.map((it) => (
                  <FieldRow
                    key={it.uid}
                    item={it}
                    open={openUid === it.uid}
                    onToggle={() => setOpenUid((u) => (u === it.uid ? null : it.uid))}
                    onChange={(f) => setItems((p) => p.map((x) => (x.uid === it.uid ? { ...x, f } : x)))}
                    onRemove={() => setItems((p) => p.filter((x) => x.uid !== it.uid))}
                    error={keyErr(it.f)}
                    keyTouched={touchedKeys.has(it.uid)}
                    onKeyTouched={() => setTouchedKeys((s) => new Set(s).add(it.uid))}
                    allKeys={allKeys}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>

          <div className="flex flex-wrap items-end gap-2 rounded-xl border-[3px] border-dashed border-border p-3">
            <Field id="fb-newtype" label="New field type" className="min-w-48 flex-1">
              <Select id="fb-newtype" value={newType} onChange={(e) => setNewType(e.target.value as FieldType)} className="h-11">
                {FIELD_TYPES.map((t) => (
                  <option key={t} value={t}>{FIELD_TYPE_LABELS[t]}</option>
                ))}
              </Select>
            </Field>
            <Button type="button" variant="sky" size="sm" onClick={addField} className="h-11">
              <Plus aria-hidden /> Add field
            </Button>
          </div>

          <section aria-labelledby="fb-history" className="brutal-sm bg-card p-4">
            <h3 id="fb-history" className="mb-3 flex items-center gap-2 text-2xl"><History className="size-5" aria-hidden /> Version history</h3>
            <ol className="flex flex-col divide-y-2 divide-border/15">
              {[...versions].sort((a, b) => b.version - a.version).map((v) => (
                <li key={v.version} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span className="flex flex-wrap items-center gap-2">
                    <strong className="font-display text-xl">v{v.version}</strong>
                    {v.version === currentVersion && <span className="rounded-full border-2 border-ink bg-volt px-2 text-xs font-bold text-ink">LIVE</span>}
                    <span className="text-muted-foreground">{formatDateTime(v.createdAt)} · {v.fields.length} fields · {v.bookings} booking{v.bookings === 1 ? "" : "s"}</span>
                  </span>
                  <button type="button" onClick={() => loadVersion(v)} className="inline-flex items-center gap-1 rounded-lg border-2 border-border px-2 py-1 font-semibold hover:bg-muted">
                    <RotateCcw className="size-4" aria-hidden /> Load
                  </button>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside aria-label="Live preview" className="min-w-0 lg:sticky lg:top-4 lg:self-start">
          <div className="brutal bg-background p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h3 className="text-3xl">Preview</h3>
              <span className="rounded-full border-2 border-ink bg-bubble px-2.5 py-0.5 font-display text-base text-ink">Runner 1</span>
            </div>
            <Preview fields={fields} categories={categories} />
            <p className="mt-4 border-t-2 border-border/20 pt-3 text-xs text-muted-foreground">The lead runner is also asked for email + phone. Hidden fields aren&apos;t shown.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
