"use client";

import { useId, useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ACCEPT_IMAGES, uploadImage } from "./upload-client";

/** Single image picker that uploads immediately and reports the stored URL. */
export function ImageUpload({
  value,
  onChange,
  folder,
  label,
  aspect = "aspect-[16/9]",
  className,
}: {
  value: string;
  onChange: (url: string) => void;
  folder: "events" | "content";
  label: string;
  aspect?: string;
  className?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  async function pick(files: FileList | null) {
    const f = files?.[0];
    if (!f) return;
    setBusy(true);
    try {
      const r = await uploadImage(f, folder);
      onChange(r.url);
      toast.success("Image uploaded. Save to keep it.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className={cn("relative overflow-hidden rounded-lg border-2 border-dashed border-border bg-muted", aspect)}>
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center p-4 text-center text-sm text-muted-foreground">No image yet</div>
        )}
        {busy && (
          <div className="absolute inset-0 grid place-items-center bg-background/70">
            <Loader2 className="size-8 animate-spin" aria-label="Uploading" />
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <label
          htmlFor={id}
          className="press inline-flex h-10 items-center gap-2 rounded-full border border-foreground/25 px-4 font-display text-lg text-foreground hover:border-foreground focus-within:outline focus-within:outline-[3px] focus-within:outline-ring"
        >
          <ImagePlus aria-hidden className="size-5" /> {value ? "Replace" : "Upload"} {label}
          <input id={id} ref={input} type="file" accept={ACCEPT_IMAGES} className="sr-only" onChange={(e) => pick(e.target.files)} disabled={busy} />
        </label>
        {value && (
          <button type="button" onClick={() => onChange("")} className="press inline-flex h-10 items-center gap-1.5 rounded-lg border-2 border-border bg-card px-3 text-sm font-bold shadow-brutal-sm">
            <Trash2 aria-hidden className="size-4" /> Remove
          </button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">JPG, PNG, WebP or AVIF · max 8 MB</p>
    </div>
  );
}
