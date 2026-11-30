"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setEventStatus } from "../_actions/events";
import { run } from "../_lib/client";

/** Inline status changer for the events table. */
export function EventStatusSelect({ id, status, title }: { id: string; status: string; title: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <select
      aria-label={`Status of ${title}`}
      value={status}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value;
        start(async () => {
          const r = await run(setEventStatus(id, next));
          if (r.ok) router.refresh();
        });
      }}
      className="h-9 rounded-md border-2 border-border bg-card px-2 text-sm font-semibold disabled:opacity-50"
    >
      <option value="draft">Draft</option>
      <option value="published">Published</option>
      <option value="closed">Closed</option>
      <option value="completed">Completed</option>
    </select>
  );
}
