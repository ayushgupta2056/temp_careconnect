"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useCallback, useEffect, useState } from "react";

export type GalleryItem = { id: string; url: string; alt: string; caption: string; width: number | null; height: number | null };

/** Masonry gallery with an accessible lightbox (focus-trapped dialog, ←/→/Esc). */
export function Gallery({ items }: { items: GalleryItem[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const open = index !== null;
  const go = useCallback((d: number) => setIndex((i) => (i === null ? i : (i + d + items.length) % items.length)), [items.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, go]);

  const current = index !== null ? items[index] : null;
  return (
    <>
      <ul className="columns-2 gap-4 md:columns-3 [&>li]:mb-4">
        {items.map((img, i) => (
          <li key={img.id} className="break-inside-avoid">
            <button
              type="button"
              onClick={() => setIndex(i)}
              className="group relative block w-full overflow-hidden rounded-[14px] bg-card"
              aria-label={`Open photo: ${img.alt || img.caption || `photo ${i + 1}`}`}
            >
              <Image
                src={img.url}
                alt={img.alt}
                width={img.width ?? 800}
                height={img.height ?? 1000}
                sizes="(max-width: 768px) 50vw, 33vw"
                className="h-auto w-full object-cover grayscale transition duration-700 group-hover:scale-105 group-hover:grayscale-0"
                loading="lazy"
              />
              {img.caption && (
                <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-ink/90 to-transparent px-3 pb-2 pt-8 text-left font-display text-xl tracking-[0.06em] text-paper">{img.caption}</span>
              )}
            </button>
          </li>
        ))}
      </ul>

      <Dialog.Root open={open} onOpenChange={(o) => !o && setIndex(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/90" />
          <Dialog.Content className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 focus:outline-none" aria-describedby={undefined}>
            <Dialog.Title className="sr-only">{current?.alt || "Photo"}</Dialog.Title>
            {current && (
              <figure className="flex max-h-full w-full max-w-4xl flex-col items-center">
                <div className="relative h-[70dvh] w-full">
                  <Image src={current.url} alt={current.alt} fill sizes="100vw" className="object-contain" />
                </div>
                {current.caption && <figcaption className="mt-4 text-center font-display text-3xl text-paper">{current.caption}</figcaption>}
                <p className="mt-1 text-sm text-paper/70">{(index ?? 0) + 1} / {items.length}</p>
              </figure>
            )}
            <div className="fixed inset-x-0 bottom-6 flex justify-center gap-3">
              <button type="button" onClick={() => go(-1)} className="press grid size-14 place-items-center rounded-full border-[3px] border-ink bg-paper text-ink shadow-brutal" aria-label="Previous photo">
                <ChevronLeft className="size-7" />
              </button>
              <Dialog.Close className="press grid size-14 place-items-center rounded-full border-[3px] border-ink bg-volt text-ink shadow-brutal" aria-label="Close">
                <X className="size-7" />
              </Dialog.Close>
              <button type="button" onClick={() => go(1)} className="press grid size-14 place-items-center rounded-full border-[3px] border-ink bg-paper text-ink shadow-brutal" aria-label="Next photo">
                <ChevronRight className="size-7" />
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
