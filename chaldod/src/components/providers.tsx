"use client";

import { MotionConfig } from "motion/react";
import { Toaster } from "sonner";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      {children}
      <Toaster
        position="top-center"
        toastOptions={{
          classNames: {
            toast: "!rounded-xl !border-[3px] !border-ink !shadow-[4px_4px_0_#0b0b0f] !bg-paper !text-ink !font-sans",
            title: "!font-bold",
          },
        }}
      />
    </MotionConfig>
  );
}
