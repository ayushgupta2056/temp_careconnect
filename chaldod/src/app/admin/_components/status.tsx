import { Sticker } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

type Tone = React.ComponentProps<typeof Sticker>["tone"];

const BOOKING_TONES: Record<string, Tone> = {
  confirmed: "success",
  paid: "sky",
  pending: "warning",
  failed: "danger",
  expired: "paper",
  refunded: "bubble",
  cancelled: "paper",
};
const EVENT_TONES: Record<string, Tone> = { draft: "paper", published: "volt", closed: "warning", completed: "sky" };

/** Compact status pill for dense tables (smaller than the marketing Sticker). */
export function StatusPill({ status, kind = "booking", className }: { status: string; kind?: "booking" | "event" | "email" | "payment"; className?: string }) {
  const tone =
    kind === "event"
      ? EVENT_TONES[status]
      : kind === "payment"
        ? ({ captured: "success", created: "warning", failed: "danger" } as Record<string, Tone>)[status]
        : kind === "email"
        ? ({ sent: "success", captured: "sky", queued: "warning", failed: "danger" } as Record<string, Tone>)[status]
        : BOOKING_TONES[status];
  return (
    <Sticker tone={tone ?? "paper"} className={cn("!px-2 !py-0 text-sm !shadow-none", className)}>
      {status.toUpperCase()}
    </Sticker>
  );
}
