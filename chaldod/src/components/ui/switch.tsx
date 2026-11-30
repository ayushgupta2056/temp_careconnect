"use client";

import { Switch as S } from "radix-ui";
import { cn } from "@/lib/utils";

/** Chunky on/off toggle. Always pair with a visible label (aria-labelledby or <label htmlFor>). */
export function Switch({ className, ...props }: React.ComponentProps<typeof S.Root>) {
  return (
    <S.Root
      className={cn(
        "relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border-[3px] border-border bg-muted shadow-brutal-sm transition-colors",
        "data-[state=checked]:border-ink data-[state=checked]:bg-volt disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <S.Thumb className="block size-5 translate-x-0.5 rounded-full border-2 border-ink bg-card transition-transform data-[state=checked]:translate-x-[26px] data-[state=checked]:bg-ink" />
    </S.Root>
  );
}
