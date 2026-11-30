/** Shared (client-safe) admin types. */
export type ActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export const ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: "dashboard" },
  { href: "/admin/events", label: "Events", icon: "events" },
  { href: "/admin/attendees", label: "Attendees", icon: "attendees" },
  { href: "/admin/content", label: "Content", icon: "content" },
  { href: "/admin/gallery", label: "Gallery", icon: "gallery" },
  { href: "/admin/volunteers", label: "Volunteers", icon: "volunteers" },
  { href: "/admin/settings", label: "Settings", icon: "settings" },
  { href: "/admin/outbox", label: "Email outbox", icon: "outbox" },
] as const;
