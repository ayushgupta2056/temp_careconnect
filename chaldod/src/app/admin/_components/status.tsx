import { cn } from "@/lib/utils";

type Tone = "accent" | "success" | "warning" | "danger" | "info" | "neutral";

const TONE_CLS: Record<Tone, string> = {
  accent: "bg-volt text-ink border-transparent",
  success: "bg-success-bg text-ink border-transparent",
  warning: "bg-warning-bg text-ink border-transparent",
  danger: "bg-danger-bg text-ink border-transparent",
  info: "bg-sky text-ink border-transparent",
  neutral: "bg-transparent text-muted-foreground border-border",
};

const TONES: Record<string, Record<string, Tone>> = {
  booking: { confirmed: "success", paid: "info", pending: "warning", failed: "danger", expired: "neutral", refunded: "neutral", cancelled: "neutral" },
  event: { draft: "neutral", published: "accent", closed: "warning", completed: "neutral" },
  email: { sent: "success", captured: "info", queued: "warning", failed: "danger" },
  payment: { captured: "success", created: "warning", failed: "danger" },
};

/** Compact, calm status label for dense tables. Text always carries the meaning (never colour alone). */
export function StatusPill({ status, kind = "booking", className }: { status: string; kind?: "booking" | "event" | "email" | "payment"; className?: string }) {
  const tone = TONES[kind][status] ?? "neutral";
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-[5px] border px-1.5 py-0.5 text-[11px] font-bold uppercase leading-none tracking-wider", TONE_CLS[tone], className)}>
      {status}
    </span>
  );
}
