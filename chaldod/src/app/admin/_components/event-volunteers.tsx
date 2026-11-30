"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CheckCircle2, KeyRound, Save, UserPlus, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, fieldAria } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { createNamedPin, revokeNamedPin, setEventVolunteers, setScannerPin } from "../_actions/events";
import { run } from "../_lib/client";

export function EventVolunteers({
  eventId,
  volunteers,
  assigned,
  pinSet,
  namedPins,
}: {
  eventId: string;
  volunteers: { id: string; name: string; email: string; active: boolean }[];
  assigned: string[];
  pinSet: boolean;
  namedPins: { id: string; name: string; createdAt: string }[];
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
      <NamedPins eventId={eventId} pins={namedPins} />
      <section className="brutal-sm bg-card p-4 sm:p-5" aria-labelledby="vol-h">
        <h2 id="vol-h" className="mb-1 text-3xl">Assigned volunteers</h2>
        <p className="mb-4 text-sm text-muted-foreground">They sign in at <span className="font-mono">/scan/login</span> with their own account and can only check in this event&apos;s runners.</p>
        {volunteers.length === 0 ? (
          <p className="rounded-lg border-2 border-dashed border-border p-4 text-sm">
            No volunteer accounts yet. <Link href="/admin/volunteers" className="font-semibold underline">Create one</Link>.
          </p>
        ) : (
          <fieldset>
            <legend className="sr-only">Volunteers for this event</legend>
            <ul className="flex flex-col gap-2">
              {volunteers.map((v) => (
                <li key={v.id}>
                  <label className={cn("flex items-center gap-3 rounded-lg border-2 border-border px-3 py-2", sel.has(v.id) && "bg-volt text-ink border-ink", !v.active && "opacity-60")}>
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
        <h2 id="pin-h" className="mb-1 flex items-center gap-2 text-3xl"><KeyRound className="size-6" aria-hidden /> Shared PIN (optional)</h2>
        <p className="mb-4 text-sm text-muted-foreground">A shared 4–8 digit PIN lets helpers without an account scan tickets for this event only. We store a hash, so the PIN can&apos;t be shown again after saving.</p>
        <p className={cn("mb-4 inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-sm font-bold text-ink", pinSet ? "bg-success-bg" : "bg-paper")} role="status">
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

/** Personal PINs: name + PIN per volunteer. Check-ins are recorded under that name on every phone. */
function NamedPins({ eventId, pins }: { eventId: string; pins: { id: string; name: string; createdAt: string }[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [errs, setErrs] = useState<{ name?: string; pin?: string; form?: string }>({});
  const [saving, start] = useTransition();
  const suggest = () => setPin(String(Math.floor(1000 + Math.random() * 9000)));
  return (
    <section className="brutal-sm bg-card p-4 sm:p-5 lg:col-span-2" aria-labelledby="np-h">
      <h2 id="np-h" className="mb-1 flex items-center gap-2 text-3xl"><KeyRound className="size-6" aria-hidden /> Volunteer PINs</h2>
      <p className="mb-4 text-sm text-muted-foreground">
        Give each volunteer their own PIN. They sign in at <span className="font-mono">/scan/login</span> → PIN tab with just the event and their PIN.
        Every check-in is saved under their name, so any other phone that scans the same ticket sees &quot;Already checked in by …&quot;.
      </p>
      <div className="grid gap-5 md:grid-cols-[1fr_1.2fr]">
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const ne: typeof errs = {};
            if (!name.trim()) ne.name = "Add a name";
            if (!/^\d{4,8}$/.test(pin)) ne.pin = "4–8 digits";
            setErrs(ne);
            if (Object.keys(ne).length) return;
            start(async () => {
              const r = await run(createNamedPin(eventId, name, pin));
              if (r.ok) {
                setName("");
                setPin("");
                setErrs({});
                router.refresh();
              } else setErrs({ form: r.error, ...(r.fieldErrors ?? {}) });
            });
          }}
        >
          <Field id="np-name" label="Volunteer name" required error={errs.name}>
            <Input {...fieldAria("np-name", errs.name)} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="e.g. Asha" autoComplete="off" />
          </Field>
          <Field id="np-pin" label="PIN" required error={errs.pin} help="Write it down now: it can't be shown again.">
            <div className="flex gap-2">
              <Input
                {...fieldAria("np-pin", errs.pin, true)}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))}
                inputMode="numeric"
                autoComplete="off"
                className="max-w-40 font-mono text-xl tracking-[0.3em]"
                placeholder="4821"
              />
              <Button type="button" size="sm" variant="paper" onClick={suggest} className="h-12">Suggest</Button>
            </div>
          </Field>
          {errs.form && <p role="alert" className="text-sm font-semibold text-danger">{errs.form}</p>}
          <Button type="submit" size="sm" loading={saving} className="w-fit">{!saving && <UserPlus aria-hidden />} Create PIN</Button>
        </form>
        <div>
          {pins.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No volunteer PINs yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {pins.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{p.name}</span>
                    <span className="block text-xs text-muted-foreground">PIN set · {new Date(p.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                  </span>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={saving}
                    onClick={() => {
                      if (!confirm(`Revoke ${p.name}'s PIN? They'll be signed out of the scanner.`)) return;
                      start(async () => { const r = await run(revokeNamedPin(p.id)); if (r.ok) router.refresh(); });
                    }}
                  >
                    Revoke
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
