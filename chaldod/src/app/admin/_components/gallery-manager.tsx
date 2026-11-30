"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, ImagePlus, Save, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { deleteGalleryImage, reorderGallery, updateGalleryImage } from "../_actions/gallery";
import { run } from "../_lib/client";
import { ACCEPT_IMAGES, MAX_MB, uploadImage } from "./upload-client";

type Img = { id: string; url: string; alt: string; caption: string; eventId: string; width: number | null; height: number | null };
type Ev = { id: string; title: string };
type Staged = { key: string; file: File; preview: string; alt: string; caption: string; eventId: string; status: "ready" | "uploading" | "error"; error?: string };

const OK_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

function EventSelect({ id, value, onChange, events }: { id: string; value: string; onChange: (v: string) => void; events: Ev[] }) {
  return (
    <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="h-10 text-sm">
      <option value="">No event</option>
      {events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
    </Select>
  );
}

function Tile({ img, events, onDeleted }: { img: Img; events: Ev[]; onDeleted: () => void }) {
  const router = useRouter();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: img.id });
  const [d, setD] = useState({ alt: img.alt, caption: img.caption, eventId: img.eventId });
  const [pending, start] = useTransition();
  const dirty = d.alt !== img.alt || d.caption !== img.caption || d.eventId !== img.eventId;
  const idp = `g-${img.id}`;
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("brutal-sm flex flex-col overflow-hidden bg-card", isDragging && "relative z-10 shadow-brutal-lg")}>
      <div className="relative aspect-[4/3] bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={img.url} alt={img.alt} className="size-full object-cover" loading="lazy" />
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Reorder photo: ${img.alt || "untitled"}. Space to pick up, arrows to move.`}
          className="absolute left-2 top-2 grid size-9 cursor-grab touch-none place-items-center rounded-md border-2 border-ink bg-paper text-ink active:cursor-grabbing"
        >
          <GripVertical className="size-5" aria-hidden />
        </button>
        {img.width && img.height ? <span className="absolute bottom-2 right-2 rounded bg-ink/75 px-1.5 py-0.5 font-mono text-[11px] text-paper">{img.width}×{img.height}</span> : null}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div>
          <Label htmlFor={`${idp}-alt`} className="text-xs">Alt text *</Label>
          <Input id={`${idp}-alt`} className="h-10 text-sm" value={d.alt} maxLength={200} aria-invalid={d.alt.trim().length < 3 ? true : undefined} onChange={(e) => setD({ ...d, alt: e.target.value })} />
        </div>
        <div>
          <Label htmlFor={`${idp}-cap`} className="text-xs">Caption</Label>
          <Input id={`${idp}-cap`} className="h-10 text-sm" value={d.caption} maxLength={200} onChange={(e) => setD({ ...d, caption: e.target.value })} />
        </div>
        <div>
          <Label htmlFor={`${idp}-ev`} className="text-xs">Past event</Label>
          <EventSelect id={`${idp}-ev`} value={d.eventId} onChange={(v) => setD({ ...d, eventId: v })} events={events} />
        </div>
        <div className="mt-auto flex justify-between gap-2 pt-1">
          <Button
            type="button"
            size="sm"
            variant="danger"
            disabled={pending}
            onClick={() => {
              if (!confirm("Delete this photo?")) return;
              start(async () => {
                const r = await run(deleteGalleryImage(img.id));
                if (r.ok) onDeleted();
              });
            }}
            aria-label={`Delete photo: ${img.alt}`}
          >
            <Trash2 aria-hidden />
          </Button>
          <Button type="button" size="sm" disabled={!dirty} loading={pending} onClick={() => start(async () => { const r = await run(updateGalleryImage(img.id, d)); if (r.ok) router.refresh(); })}>
            {!pending && <Save aria-hidden />} Save
          </Button>
        </div>
      </div>
    </li>
  );
}

export function GalleryManager({ images, events }: { images: Img[]; events: Ev[] }) {
  const router = useRouter();
  const [order, setOrder] = useState(images.map((i) => i.id));
  const [staged, setStaged] = useState<Staged[]>([]);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const ids = images.map((i) => i.id).join();
  const [lastIds, setLastIds] = useState(ids);
  if (ids !== lastIds) {
    setLastIds(ids);
    setOrder(images.map((i) => i.id));
  }
  const byId = new Map(images.map((i) => [i.id, i]));
  const list = order.map((id) => byId.get(id)).filter((x): x is Img => !!x);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  // free object URLs
  const stagedRef = useRef(staged);
  useEffect(() => {
    stagedRef.current = staged;
  }, [staged]);
  useEffect(() => () => stagedRef.current.forEach((s) => URL.revokeObjectURL(s.preview)), []);

  function pick(files: FileList | null) {
    if (!files) return;
    const next: Staged[] = [];
    for (const file of Array.from(files)) {
      if (!OK_TYPES.includes(file.type)) {
        toast.error(`${file.name}: only JPG, PNG, WebP or AVIF`);
        continue;
      }
      if (file.size > MAX_MB * 1024 * 1024) {
        toast.error(`${file.name} is larger than ${MAX_MB} MB`);
        continue;
      }
      next.push({ key: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`, file, preview: URL.createObjectURL(file), alt: "", caption: "", eventId: "", status: "ready" });
    }
    setStaged((p) => [...p, ...next]);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function uploadAll() {
    const missing = staged.filter((s) => s.alt.trim().length < 3);
    if (missing.length) {
      toast.error("Add alt text (what's in the photo) to every image first.");
      document.getElementById(`st-${missing[0].key}-alt`)?.focus();
      return;
    }
    setUploading(true);
    let ok = 0;
    for (const s of staged) {
      setStaged((p) => p.map((x) => (x.key === s.key ? { ...x, status: "uploading", error: undefined } : x)));
      try {
        await uploadImage(s.file, "gallery", "/api/admin/gallery", { alt: s.alt, caption: s.caption, eventId: s.eventId });
        ok++;
        URL.revokeObjectURL(s.preview);
        setStaged((p) => p.filter((x) => x.key !== s.key));
      } catch (e) {
        setStaged((p) => p.map((x) => (x.key === s.key ? { ...x, status: "error", error: e instanceof Error ? e.message : "Failed" } : x)));
      }
    }
    setUploading(false);
    if (ok) toast.success(`${ok} photo${ok === 1 ? "" : "s"} added`);
    router.refresh();
  }

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const next = arrayMove(order, order.indexOf(String(active.id)), order.indexOf(String(over.id)));
    const prev = order;
    setOrder(next);
    void run(reorderGallery(next)).then((r) => {
      if (!r.ok) setOrder(prev);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="up-h" className="brutal-sm bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="up-h" className="text-3xl">Add photos</h2>
            <p className="text-sm text-muted-foreground">JPG, PNG, WebP or AVIF, up to {MAX_MB} MB each. Alt text is required so screen-reader users know what&apos;s in the photo.</p>
          </div>
          <label className="press inline-flex h-11 cursor-pointer items-center gap-2 rounded-md border-2 border-ink bg-volt px-4 font-display text-xl text-ink shadow-brutal-sm focus-within:outline focus-within:outline-[3px] focus-within:outline-ring">
            <ImagePlus className="size-5" aria-hidden /> Choose photos
            <input ref={inputRef} type="file" multiple accept={ACCEPT_IMAGES} className="sr-only" onChange={(e) => pick(e.target.files)} disabled={uploading} />
          </label>
        </div>
        {staged.length > 0 && (
          <>
            <ul className="mt-4 flex flex-col gap-3">
              {staged.map((s) => (
                <li key={s.key} className={cn("grid gap-3 rounded-md border-2 border-border p-3 sm:grid-cols-[7rem_1fr]", s.status === "error" && "border-danger")}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.preview} alt="" className="aspect-[4/3] w-full rounded object-cover sm:w-28" />
                  <div className="grid gap-2 md:grid-cols-[1.5fr_1fr_1fr_auto] md:items-end">
                    <div>
                      <Label htmlFor={`st-${s.key}-alt`} className="text-xs">Alt text *</Label>
                      <Input id={`st-${s.key}-alt`} className="h-10 text-sm" value={s.alt} maxLength={200} placeholder="Runners crossing the finish at sunrise" onChange={(e) => setStaged((p) => p.map((x) => (x.key === s.key ? { ...x, alt: e.target.value } : x)))} />
                    </div>
                    <div>
                      <Label htmlFor={`st-${s.key}-cap`} className="text-xs">Caption</Label>
                      <Input id={`st-${s.key}-cap`} className="h-10 text-sm" value={s.caption} maxLength={200} onChange={(e) => setStaged((p) => p.map((x) => (x.key === s.key ? { ...x, caption: e.target.value } : x)))} />
                    </div>
                    <div>
                      <Label htmlFor={`st-${s.key}-ev`} className="text-xs">Past event</Label>
                      <EventSelect id={`st-${s.key}-ev`} value={s.eventId} events={events} onChange={(v) => setStaged((p) => p.map((x) => (x.key === s.key ? { ...x, eventId: v } : x)))} />
                    </div>
                    <button type="button" aria-label={`Remove ${s.file.name}`} disabled={uploading} className="grid size-10 place-items-center rounded-md border-2 border-border hover:bg-muted" onClick={() => { URL.revokeObjectURL(s.preview); setStaged((p) => p.filter((x) => x.key !== s.key)); }}>
                      <X className="size-4" aria-hidden />
                    </button>
                    <p className="text-xs text-muted-foreground md:col-span-4">
                      {s.file.name} · {(s.file.size / 1024 / 1024).toFixed(1)} MB
                      {s.status === "uploading" && " · uploading…"}
                      {s.error && <span className="font-semibold text-danger"> · {s.error}</span>}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            <Button type="button" className="mt-4" size="sm" onClick={uploadAll} loading={uploading}>
              {!uploading && <Upload aria-hidden />} Upload {staged.length} photo{staged.length === 1 ? "" : "s"}
            </Button>
          </>
        )}
      </section>

      {list.length === 0 ? (
        <EmptyState icon={<ImagePlus className="size-7" />} title="No photos yet" body="Upload run-day photos. They appear in the home page gallery in this order." />
      ) : (
        <section aria-labelledby="lib-h">
          <h2 id="lib-h" className="mb-1 text-3xl">Library</h2>
          <p className="mb-3 text-sm text-muted-foreground">Drag the handle to reorder (keyboard: focus the handle, space, arrow keys, space). Order saves automatically.</p>
          <DndContext id="gallery-dnd" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={list.map((i) => i.id)} strategy={rectSortingStrategy}>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {list.map((img) => (
                  <Tile key={img.id} img={img} events={events} onDeleted={() => router.refresh()} />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        </section>
      )}
    </div>
  );
}
