"use client";
import { toast } from "sonner";
import type { ActionResult } from "./types";

/** Runs a server action, toasts the outcome, never throws. */
export async function run<T>(p: Promise<ActionResult<T>>, success?: string): Promise<ActionResult<T>> {
  try {
    const r = await p;
    if (r.ok) toast.success(r.message ?? success ?? "Saved");
    else toast.error(r.error);
    return r;
  } catch (e) {
    const msg = e instanceof Error && /signed in|Forbidden/i.test(e.message) ? "Your session expired. Sign in again." : "Something went wrong. Try again.";
    toast.error(msg);
    return { ok: false, error: msg };
  }
}
