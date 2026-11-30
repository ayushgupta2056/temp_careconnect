import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "press inline-flex items-center justify-center gap-2 whitespace-nowrap font-display tracking-[0.08em] border border-transparent rounded-full text-ink select-none disabled:opacity-50 disabled:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-volt hover:bg-[#c4f01f]",
        flare: "bg-flare",
        bubble: "bg-bubble",
        sky: "bg-sky",
        ink: "bg-ink text-paper dark:bg-paper dark:text-ink",
        brand: "bg-brand text-white border-brand",
        outline: "bg-transparent text-foreground border-foreground/30 hover:border-foreground",
        paper: "bg-transparent text-foreground border-foreground/25 hover:border-foreground hover:bg-foreground/5",
        ghost: "border-transparent shadow-none bg-transparent text-foreground hover:bg-muted hover:shadow-none hover:translate-x-0 hover:translate-y-0",
        danger: "bg-danger-bg",
      },
      size: {
        sm: "h-10 px-4 text-lg",
        md: "h-12 px-6 text-xl",
        lg: "h-14 px-8 text-2xl",
        icon: "h-11 w-11 p-0 text-lg",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean };

export function Button({ className, variant, size, asChild, loading, children, disabled, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {asChild ? children : (
        <>
          {loading && <Loader2 className="animate-spin" aria-hidden />}
          {children}
        </>
      )}
    </Comp>
  );
}
