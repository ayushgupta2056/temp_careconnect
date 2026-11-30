"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Copy, KeyRound, Power, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input, fieldAria } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/misc";
import { cn, formatEventDate } from "@/lib/utils";
import { createVolunteer, resetVolunteerPassword, setVolunteerActive, setVolunteerEvents } from "../_actions/volunteers";
import { run } from "../_lib/client";

type Person = { id: string; name: string; email: string; active: boolean; createdAt: string; eventIds: string[] };
type Ev = { id: string; title: string; status: string; startsAt: string };

function EventPicker({ events, value, onChange, idp }: { events: Ev[]; value: string[]; onChange: (v: string[]) => void; idp: string }) {
  const upcoming = events.filter((e) => e.status !== "completed");
  const list = upcoming.length ? upcoming : events;
  if (!events.length) return <p className="text-sm text-muted-foreground">No events yet.</p>;
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-bold uppercase tracking-wide">Can scan for</legend>
      <div className="flex flex-wrap gap-2">
        {list.map((e) => {
          const on = value.includes(e.id);
          return (
            <label key={e.id} className={cn("flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-sm", on ? "border-ink bg-volt text-ink" : "border-border")}>
              <input
                id={`${idp}-${e.id}`}
                type="checkbox"
                className="size-4 accent-[var(--ink)]"
                checked={on}
                onChange={(x) => onChange(x.target.checked ? [...value, e.id] : value.filter((v) => v !== e.id))}
              />
              <span className="font-semibold">{e.title}</span>
              <span className={cn("text-xs", on ? "text-ink/70" : "text-muted-foreground")}>{formatEventDate(e.startsAt)}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Row({ p, events, onSecret }: { p: Person; events: Ev[]; onSecret: (s: { email: string; password: string; title: string }) => void }) {
  const router = useRouter();
  const [sel, setSel] = useState(p.eventIds);
  const [pending, start] = useTransition();
  const dirty = [...sel].sort().join() !== [...p.eventIds].sort().join();
  return (
    <li className={cn("brutal-sm bg-card p-4", !p.active && "opacity-70")}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold">{p.name} {!p.active && <span className="ml-1 rounded border border-border px-1.5 text-xs font-bold uppercase text-muted-foreground">Deactivated</span>}</p>
          <p className="truncate text-sm text-muted-foreground">{p.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="paper"
            disabled={pending}
            onClick={() => {
              if (!confirm(`Generate a new temporary password for ${p.name}? The old one stops working.`)) return;
              start(async () => {
                const r = await run(resetVolunteerPassword(p.id));
                if (r.ok && r.data) onSecret({ ...r.data, title: `New password for ${p.name}` });
              });
            }}
          >
            <KeyRound aria-hidden /> Reset password
          </Button>
          <Button size="sm" variant={p.active ? "danger" : "paper"} disabled={pending} onClick={() => start(async () => { const r = await run(setVolunteerActive(p.id, !p.active)); if (r.ok) router.refresh(); })}>
            <Power aria-hidden /> {p.active ? "Deactivate" : "Reactivate"}
          </Button>
        </div>
      </div>
      <EventPicker idp={`v-${p.id}`} events={events} value={sel} onChange={setSel} />
      {dirty && (
        <Button size="sm" className="mt-3" loading={pending} onClick={() => start(async () => { const r = await run(setVolunteerEvents(p.id, sel)); if (r.ok) router.refresh(); })}>
          Save events
        </Button>
      )}
    </li>
  );
}

export function VolunteersManager({ people, events }: { people: Person[]; events: Ev[] }) {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", eventIds: [] as string[] });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [secret, setSecret] = useState<{ email: string; password: string; title: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  async function copy() {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(`Scanner login: ${location.origin}/scan/login\nEmail: ${secret.email}\nTemporary password: ${secret.password}`);
      setCopied(true);
      toast.success("Copied");
    } catch {
      toast.error("Couldn't copy. Select the text manually.");
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[22rem_1fr]">
      <form
        className="brutal-sm h-fit bg-card p-4 sm:p-5"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await run(createVolunteer(form));
            setErrors(r.ok ? {} : (r.fieldErrors ?? {}));
            if (r.ok && r.data) {
              setSecret({ ...r.data, title: `Account created for ${form.name}` });
              setCopied(false);
              setForm({ name: "", email: "", eventIds: [] });
              router.refresh();
            }
          });
        }}
      >
        <h2 className="mb-1 text-3xl">Add volunteer</h2>
        <p className="mb-4 text-sm text-muted-foreground">We generate a strong temporary password and show it once.</p>
        <div className="flex flex-col gap-4">
          <Field id="v-name" label="Name" required error={errors.name}>
            <Input {...fieldAria("v-name", errors.name)} value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="off" />
          </Field>
          <Field id="v-email" label="Email" required error={errors.email}>
            <Input {...fieldAria("v-email", errors.email)} type="email" value={form.email} maxLength={200} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="off" />
          </Field>
          <EventPicker idp="v-new" events={events} value={form.eventIds} onChange={(eventIds) => setForm({ ...form, eventIds })} />
          <Button type="submit" size="sm" loading={pending} className="w-fit">
            {!pending && <UserPlus aria-hidden />} Create account
          </Button>
        </div>
      </form>

      <div>
        {people.length === 0 ? (
          <EmptyState icon={<UserPlus className="size-7" />} title="No volunteers yet" body="Add the people who'll scan tickets at the start line. You can also set a shared scanner PIN per event." />
        ) : (
          <ul className="flex flex-col gap-3">
            {people.map((p) => (
              <Row key={p.id} p={p} events={events} onSecret={(s) => { setSecret(s); setCopied(false); }} />
            ))}
          </ul>
        )}
      </div>

      <Dialog open={!!secret} onOpenChange={(o) => !o && setSecret(null)}>
        <DialogContent title={secret?.title ?? ""} description="Share this privately. It won't be shown again." className="max-w-lg">
          {secret && (
            <div className="flex flex-col gap-4">
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted-foreground">Sign in at</dt>
                <dd className="font-mono">/scan/login</dd>
                <dt className="text-muted-foreground">Email</dt>
                <dd className="break-all font-mono">{secret.email}</dd>
                <dt className="text-muted-foreground">Password</dt>
                <dd className="select-all rounded-md border border-border bg-muted px-2 py-1.5 font-mono text-base tracking-wider">{secret.password}</dd>
              </dl>
              <p className="text-sm text-muted-foreground">Ask them to keep it safe. You can reset it any time.</p>
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="paper" onClick={copy}>{copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? "Copied" : "Copy login details"}</Button>
                <Button size="sm" onClick={() => setSecret(null)}>Done</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
