"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CheckCircle2, KeyRound, Save, UserPlus, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, fieldAria } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { setEventVolunteers, setScannerPin } from "../_actions/events";
import { run } from "../_lib/client";

export function EventVolunteers({
  eventId,
  volunteers,
  assigned,
  pinSet,
}: {
  eventId: string;
  volunteers: { id: string; name: string; email: string; active: boolean }[];
  assigned: string[];
  pinSet: boolean;
}) {
  const router = useRouter();
  const [sel, setSel] = useState<Set<string>>(new Set(assigned));
  const [pin, setPin] = useState("");
  const [pinErr, setPinErr] = useState<string>();
  const [savingV, startV] = useTransition();
  const [savingP, startP] = useTransition();
  const dirty = [...sel].sort().join() !== [...assigned].sort().join();

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="brutal-sm bg-card p-4 sm:p-5" aria-labelledby="vol-h">
        <h2 id="vol-h" className="mb-1 text-3xl">Assigned volunteers</h2>
        <p className="mb-4 text-sm text-muted-foreground">They sign in at <span className="font-mono">/scan/login</span> with their own account and can only check in this event&apos;s runners.</p>
        {volunteers.length === 0 ? (
          <p className="rounded-xl border-2 border-dashed border-border p-4 text-sm">
            No volunteer accounts yet. <Link href="/admin/volunteers" className="font-semibold underline">Create one</Link>.
          </p>
        ) : (
          <fieldset>
            <legend className="sr-only">Volunteers for this event</legend>
            <ul className="flex flex-col gap-2">
              {volunteers.map((v) => (
                <li key={v.id}>
                  <label className={cn("flex items-center gap-3 rounded-xl border-2 border-border px-3 py-2", sel.has(v.id) && "bg-volt text-ink border-ink", !v.active && "opacity-60")}>
                    <input
                      type="checkbox"
                      className="size-5 accent-[var(--ink)]"
                      checked={sel.has(v.id)}
                      onChange={(e) =>
                        setSel((s) => {
                          const n = new Set(s);
                          if (e.target.checked) n.add(v.id);
                          else n.delete(v.id);
                          return n;
                        })
                      }
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{v.name}{!v.active && " (deactivated)"}</span>
                      <span className="block truncate text-sm opacity-80">{v.email}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={!dirty}
            loading={savingV}
            onClick={() => startV(async () => { const r = await run(setEventVolunteers(eventId, [...sel])); if (r.ok) router.refresh(); })}
          >
            {!savingV && <Save aria-hidden />} Save assignments
          </Button>
          <Button asChild size="sm" variant="paper">
            <Link href="/admin/volunteers"><UserPlus aria-hidden /> Manage volunteers</Link>
          </Button>
        </div>
      </section>

      <section className="brutal-sm bg-card p-4 sm:p-5" aria-labelledby="pin-h">
        <h2 id="pin-h" className="mb-1 flex items-center gap-2 text-3xl"><KeyRound className="size-6" aria-hidden /> Scanner PIN</h2>
        <p className="mb-4 text-sm text-muted-foreground">A shared 4–8 digit PIN lets helpers without an account scan tickets for this event only. We store a hash, so the PIN can&apos;t be shown again after saving.</p>
        <p className={cn("mb-4 inline-flex items-center gap-2 rounded-full border-2 border-ink px-3 py-1 text-sm font-bold text-ink", pinSet ? "bg-success-bg" : "bg-paper")} role="status">
          {pinSet ? <><CheckCircle2 className="size-4" aria-hidden /> PIN set ✓</> : <><XCircle className="size-4" aria-hidden /> No PIN</>}
        </p>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!/^\d{4,8}$/.test(pin)) return setPinErr("PIN must be 4–8 digits");
            startP(async () => {
              const r = await run(setScannerPin(eventId, pin));
              if (r.ok) {
                setPin("");
                setPinErr(undefined);
                router.refresh();
              } else setPinErr(r.error);
            });
          }}
        >
          <Field id="pin" label={pinSet ? "New PIN" : "PIN"} required error={pinErr}>
            <Input
              {...fieldAria("pin", pinErr)}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))}
              inputMode="numeric"
              autoComplete="off"
              pattern="\d{4,8}"
              className="max-w-48 font-mono text-xl tracking-[0.3em]"
              placeholder="••••"
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" loading={savingP}>{pinSet ? "Change PIN" : "Set PIN"}</Button>
            {pinSet && (
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={savingP}
                onClick={() => {
                  if (!confirm("Clear the PIN? Anyone signed in with it stays signed in until their session ends.")) return;
                  startP(async () => { const r = await run(setScannerPin(eventId, null)); if (r.ok) router.refresh(); });
                }}
              >
                Clear PIN
              </Button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
