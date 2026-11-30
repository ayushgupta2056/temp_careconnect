/** Prevents CSV/formula injection when opened in Excel/Sheets, and quotes per RFC 4180. */
export function csvCell(v: unknown): string {
  let str = v == null ? "" : Array.isArray(v) ? v.join("; ") : typeof v === "object" ? JSON.stringify(v) : String(v);
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}
