import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const IST = "Asia/Kolkata";

export function formatEventDate(d: Date | string, opts: Intl.DateTimeFormatOptions = {}) {
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: IST, ...opts }).format(new Date(d));
}

export function formatEventTime(d: Date | string) {
  return new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: IST }).format(new Date(d)).toUpperCase();
}

export function formatDateTime(d: Date | string) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: IST }).format(new Date(d));
}

/** {day:"12", month:"DEC", weekday:"SUN"} for the ticket-stub date block */
export function dateParts(d: Date | string) {
  const date = new Date(d);
  const get = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: IST, ...o }).format(date);
  return { day: get({ day: "2-digit" }), month: get({ month: "short" }).toUpperCase(), weekday: get({ weekday: "short" }).toUpperCase(), year: get({ year: "numeric" }) };
}

export function formatDistance(m: number | null | undefined) {
  if (!m) return "";
  return m % 1000 === 0 ? `${m / 1000}K` : `${(m / 1000).toFixed(1)}K`;
}

export const ACCENTS = {
  volt: "bg-volt",
  flare: "bg-flare",
  bubble: "bg-bubble",
  sky: "bg-sky",
} as const;
export type Accent = keyof typeof ACCENTS;
export function accentClass(a: string | null | undefined) {
  return ACCENTS[(a as Accent) ?? "volt"] ?? ACCENTS.volt;
}
