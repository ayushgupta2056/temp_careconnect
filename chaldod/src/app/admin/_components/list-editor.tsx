"use client";

import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { Input } from "@/components/ui/field";

/** Editable list of short strings with add / remove / move. */
export function ListEditor({
  id,
  items,
  onChange,
  placeholder,
  max = 20,
  maxLength = 100,
  addLabel = "Add item",
}: {
  id: string;
  items: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  max?: number;
  maxLength?: number;
  addLabel?: string;
}) {
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="flex flex-col gap-2" id={id}>
      {items.length === 0 && <p className="text-sm text-muted-foreground">Nothing yet.</p>}
      <ul className="flex flex-col gap-2">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1.5">
            <Input
              aria-label={`Item ${i + 1}`}
              value={it}
              maxLength={maxLength}
              placeholder={placeholder}
              onChange={(e) => onChange(items.map((x, k) => (k === i ? e.target.value : x)))}
              className="h-10"
            />
            <IconBtn label={`Move item ${i + 1} up`} onClick={() => move(i, -1)} disabled={i === 0}><ArrowUp /></IconBtn>
            <IconBtn label={`Move item ${i + 1} down`} onClick={() => move(i, 1)} disabled={i === items.length - 1}><ArrowDown /></IconBtn>
            <IconBtn label={`Remove item ${i + 1}`} onClick={() => onChange(items.filter((_, k) => k !== i))}><X /></IconBtn>
          </li>
        ))}
      </ul>
      {items.length < max && (
        <button type="button" onClick={() => onChange([...items, ""])} className="inline-flex w-fit items-center gap-1.5 rounded-lg border-2 border-dashed border-border px-3 py-1.5 text-sm font-bold hover:bg-muted">
          <Plus aria-hidden className="size-4" /> {addLabel}
        </button>
      )}
    </div>
  );
}

export function IconBtn({ label, children, className, ...props }: React.ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-10 shrink-0 place-items-center rounded-lg border-2 border-border bg-card hover:bg-muted disabled:opacity-30 [&_svg]:size-4 ${className ?? ""}`}
      {...props}
    >
      {children}
    </button>
  );
}
