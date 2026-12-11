"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Sends one anonymous page-view beacon per navigation (skipped for "Do Not Track"). */
export function Tracker() {
  const path = usePathname();
  useEffect(() => {
    try {
      if (navigator.doNotTrack === "1") return;
      const sp = new URLSearchParams(location.search);
      const src = sp.get("utm_source") || sp.get("ref") || undefined;
      const body = JSON.stringify({ path, ref: document.referrer || undefined, src });
      if (!navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) {
        fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => {});
      }
    } catch {}
  }, [path]);
  return null;
}
