"use client";

import { Tabs as T } from "radix-ui";
import { cn } from "@/lib/utils";

export const Tabs = T.Root;

export function TabsList({ className, ...props }: React.ComponentProps<typeof T.List>) {
  return <T.List className={cn("flex w-full gap-2 overflow-x-auto pb-2 [scrollbar-width:thin]", className)} {...props} />;
}

export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof T.Trigger>) {
  return (
    <T.Trigger
      className={cn(
        "inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border-[3px] border-border bg-card px-4 font-display text-xl tracking-wide text-card-foreground shadow-brutal-sm transition",
        "hover:-translate-y-px data-[state=active]:border-ink data-[state=active]:bg-volt data-[state=active]:text-ink [&_svg]:size-4",
        className,
      )}
      {...props}
    />
  );
}

export function TabsContent({ className, ...props }: React.ComponentProps<typeof T.Content>) {
  return <T.Content className={cn("mt-4 focus-visible:outline-none", className)} {...props} />;
}
