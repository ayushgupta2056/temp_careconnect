import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("brutal bg-card text-card-foreground", className)} {...props} />;
}

type StickerTone = "volt" | "flare" | "bubble" | "sky" | "paper" | "ink" | "success" | "warning" | "danger";
const tones: Record<StickerTone, string> = {
  volt: "bg-volt",
  flare: "bg-flare",
  bubble: "bg-bubble",
  sky: "bg-sky",
  paper: "bg-paper",
  ink: "bg-ink !text-paper",
  success: "bg-success-bg",
  warning: "bg-warning-bg",
  danger: "bg-danger-bg",
};

/** Editorial label tag. `tilt` is accepted for compatibility but intentionally ignored (no playful rotation). */
export function Sticker({ tone = "volt", tilt: _tilt, className, ...props }: React.ComponentProps<"span"> & { tone?: StickerTone; tilt?: number }) {
  return <span className={cn("sticker", tones[tone], className)} {...props} />;
}

export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div aria-hidden className={cn("animate-pulse rounded-xl bg-muted", className)} {...props} />;
}

export function SectionHeading({ kicker, title, className, children }: { kicker?: string; title: React.ReactNode; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("mb-8 flex flex-col gap-3 md:mb-10 md:flex-row md:items-end md:justify-between", className)}>
      <div>
        {kicker && <p className="mb-3 flex items-center gap-3 font-display text-lg tracking-[0.2em] text-muted-foreground"><span aria-hidden className="h-0.5 w-8 bg-volt" />{kicker}</p>}
        <h2 className="text-6xl md:text-8xl">{title}</h2>
      </div>
      {children}
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: React.ReactNode; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="brutal flex flex-col items-center gap-3 bg-card px-6 py-12 text-center dot-grid">
      {icon && <div className="grid size-16 place-items-center rounded-full border-2 border-ink bg-volt text-ink">{icon}</div>}
      <h3 className="text-4xl">{title}</h3>
      {body && <p className="max-w-md text-muted-foreground">{body}</p>}
      {action}
    </div>
  );
}

export function Container({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("mx-auto w-full max-w-6xl px-4 sm:px-6", className)} {...props} />;
}
