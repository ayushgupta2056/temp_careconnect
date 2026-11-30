"use client";

import { motion } from "motion/react";

/** Restrained entrance for the ticket right after checkout: a short slide-up + fade. Reduced motion → instant. */
export function BibReveal({ children, animate }: { children: React.ReactNode; animate: boolean }) {
  if (!animate) return <>{children}</>;
  return (
    <motion.div initial={{ opacity: 0, y: 48 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}>
      {children}
    </motion.div>
  );
}
