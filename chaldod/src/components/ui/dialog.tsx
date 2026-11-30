"use client";

import { Dialog as D } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({
  title,
  description,
  className,
  children,
  side,
  ...props
}: React.ComponentProps<typeof D.Content> & { title: React.ReactNode; description?: React.ReactNode; side?: "left" }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-[2px]" />
      <D.Content
        className={cn(
          "fixed z-50 flex flex-col bg-background text-foreground focus-visible:outline-none",
          side === "left"
            ? "inset-y-0 left-0 w-[min(20rem,88vw)] border-r-[3px] border-border"
            : "left-1/2 top-1/2 max-h-[90dvh] w-[min(56rem,calc(100vw-1.5rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl border-[3px] border-border shadow-brutal-lg",
          className,
        )}
        {...props}
      >
        <div className="flex items-start justify-between gap-4 border-b-[3px] border-border px-5 py-4">
          <div className="min-w-0">
            <D.Title className="font-display text-3xl leading-none">{title}</D.Title>
            {description ? <D.Description className="mt-1 text-sm text-muted-foreground">{description}</D.Description> : <D.Description className="sr-only">Dialog</D.Description>}
          </div>
          <D.Close className="press grid size-10 shrink-0 place-items-center rounded-xl border-[3px] border-border bg-card shadow-brutal-sm" aria-label="Close">
            <X className="size-5" aria-hidden />
          </D.Close>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
      </D.Content>
    </D.Portal>
  );
}
