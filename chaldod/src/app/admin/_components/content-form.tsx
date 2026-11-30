"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea, fieldAria } from "@/components/ui/field";
import type { SiteContent } from "@/lib/content";
import { cn } from "@/lib/utils";
import { saveContentAction } from "../_actions/content";
import { run } from "../_lib/client";
import { ImageUpload } from "./image-upload";
import { IconBtn, ListEditor } from "./list-editor";

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="brutal-sm bg-card p-4 sm:p-5">
      <h2 className="text-3xl">{title}</h2>
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </section>
  );
}

function move<T>(arr: T[], i: number, d: -1 | 1): T[] {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const n = [...arr];
  [n[i], n[j]] = [n[j], n[i]];
  return n;
}

function Counter({ v, max }: { v: string; max: number }) {
  return <span className={cn("text-xs tabular-nums", v.length > max ? "font-bold text-danger" : "text-muted-foreground")}>{v.length}/{max}</span>;
}

export function ContentForm({ initial }: { initial: SiteContent }) {
  const router = useRouter();
  const [c, setC] = useState<SiteContent>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(c) !== JSON.stringify(initial);
  const e = (k: string) => errors[k];
  const up = <K extends keyof SiteContent>(k: K, v: SiteContent[K]) => setC((p) => ({ ...p, [k]: v }));

  return (
    <form
      noValidate
      className="flex flex-col gap-5 pb-24"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const r = await run(saveContentAction({ ...c, marquee: c.marquee.map((m) => m.trim()).filter(Boolean) }));
          setErrors(r.ok ? {} : (r.fieldErrors ?? {}));
          if (r.ok) router.refresh();
        });
      }}
    >
      <div className="grid gap-5 xl:grid-cols-2">
        <Section title="Hero" hint="The first screen of the home page.">
          <Field id="c-eyebrow" label="Eyebrow" required error={e("hero.eyebrow")}>
            <Input {...fieldAria("c-eyebrow", e("hero.eyebrow"))} value={c.hero.eyebrow} maxLength={60} onChange={(x) => up("hero", { ...c.hero, eyebrow: x.target.value })} />
          </Field>
          <Field id="c-headline" label="Headline" required error={e("hero.headline")} help={<Counter v={c.hero.headline} max={80} />}>
            <Input {...fieldAria("c-headline", e("hero.headline"), true)} value={c.hero.headline} maxLength={80} onChange={(x) => up("hero", { ...c.hero, headline: x.target.value })} />
          </Field>
          <Field id="c-sub" label="Subheadline" required error={e("hero.subheadline")} help={<Counter v={c.hero.subheadline} max={240} />}>
            <Textarea {...fieldAria("c-sub", e("hero.subheadline"), true)} value={c.hero.subheadline} maxLength={240} rows={3} className="min-h-20" onChange={(x) => up("hero", { ...c.hero, subheadline: x.target.value })} />
          </Field>
          <Field id="c-cta" label="Button label" required error={e("hero.ctaLabel")}>
            <Input {...fieldAria("c-cta", e("hero.ctaLabel"))} value={c.hero.ctaLabel} maxLength={30} onChange={(x) => up("hero", { ...c.hero, ctaLabel: x.target.value })} />
          </Field>
          <div>
            <p className="mb-1.5 text-sm font-bold uppercase tracking-wide">Hero image <span className="font-normal normal-case text-muted-foreground">(optional)</span></p>
            <ImageUpload folder="content" label="hero image" value={c.hero.imageUrl ?? ""} onChange={(u) => up("hero", { ...c.hero, imageUrl: u || null })} aspect="aspect-[4/3] max-w-md" />
            {e("hero.imageUrl") && <p className="mt-1 text-sm font-semibold text-danger">{e("hero.imageUrl")}</p>}
          </div>
        </Section>

        <div className="flex flex-col gap-5">
          <Section title="Marquee" hint="Words in the scrolling band. Up to 12, 40 characters each.">
            <ListEditor id="c-marquee" items={c.marquee} onChange={(m) => up("marquee", m)} max={12} maxLength={40} addLabel="Add word" />
          </Section>

          <Section title="Stats" hint="Up to 4 numbers. Use real numbers only.">
            {c.stats.map((st, i) => (
              <div key={i} className="grid grid-cols-[1fr_6rem_4.5rem_auto] items-end gap-2">
                <Field id={`c-st-${i}-l`} label="Label" required error={e(`stats.${i}.label`)}>
                  <Input {...fieldAria(`c-st-${i}-l`, e(`stats.${i}.label`))} className="h-11" value={st.label} maxLength={30} onChange={(x) => up("stats", c.stats.map((s, k) => (k === i ? { ...s, label: x.target.value } : s)))} />
                </Field>
                <Field id={`c-st-${i}-v`} label="Number" required error={e(`stats.${i}.value`)}>
                  <Input {...fieldAria(`c-st-${i}-v`, e(`stats.${i}.value`))} className="h-11" type="number" inputMode="numeric" min={0} value={Number.isFinite(st.value) ? st.value : ""} onChange={(x) => up("stats", c.stats.map((s, k) => (k === i ? { ...s, value: Math.max(0, Math.trunc(Number(x.target.value) || 0)) } : s)))} />
                </Field>
                <Field id={`c-st-${i}-s`} label="Suffix" error={e(`stats.${i}.suffix`)}>
                  <Input {...fieldAria(`c-st-${i}-s`, e(`stats.${i}.suffix`))} className="h-11" value={st.suffix} maxLength={6} placeholder="+" onChange={(x) => up("stats", c.stats.map((s, k) => (k === i ? { ...s, suffix: x.target.value } : s)))} />
                </Field>
                <IconBtn label={`Remove stat ${i + 1}`} className="mb-0.5 h-11" onClick={() => up("stats", c.stats.filter((_, k) => k !== i))}><Trash2 /></IconBtn>
              </div>
            ))}
            {c.stats.length < 4 && (
              <button type="button" onClick={() => up("stats", [...c.stats, { label: "", value: 0, suffix: "" }])} className="inline-flex w-fit items-center gap-1.5 rounded-md border-2 border-dashed border-border px-3 py-1.5 text-sm font-bold hover:bg-muted">
                <Plus className="size-4" aria-hidden /> Add stat
              </button>
            )}
          </Section>
        </div>

        <Section title="About">
          <Field id="c-about-t" label="Title" required error={e("about.title")}>
            <Input {...fieldAria("c-about-t", e("about.title"))} value={c.about.title} maxLength={80} onChange={(x) => up("about", { ...c.about, title: x.target.value })} />
          </Field>
          <Field id="c-about-b" label="Story" required error={e("about.body")} help={<Counter v={c.about.body} max={2000} />}>
            <Textarea {...fieldAria("c-about-b", e("about.body"), true)} value={c.about.body} maxLength={2000} rows={6} onChange={(x) => up("about", { ...c.about, body: x.target.value })} />
          </Field>
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-sm font-bold uppercase tracking-wide">Values (up to 6)</legend>
            {c.about.values.map((val, i) => (
              <div key={i} className="rounded-md border-2 border-border p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-sm font-bold">Value {i + 1}</span>
                  <div className="flex gap-1">
                    <IconBtn label={`Move value ${i + 1} up`} disabled={i === 0} onClick={() => up("about", { ...c.about, values: move(c.about.values, i, -1) })}><ArrowUp /></IconBtn>
                    <IconBtn label={`Move value ${i + 1} down`} disabled={i === c.about.values.length - 1} onClick={() => up("about", { ...c.about, values: move(c.about.values, i, 1) })}><ArrowDown /></IconBtn>
                    <IconBtn label={`Remove value ${i + 1}`} onClick={() => up("about", { ...c.about, values: c.about.values.filter((_, k) => k !== i) })}><Trash2 /></IconBtn>
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-[1fr_2fr]">
                  <Input aria-label={`Value ${i + 1} title`} className="h-11" value={val.title} maxLength={40} placeholder="Every pace" onChange={(x) => up("about", { ...c.about, values: c.about.values.map((v, k) => (k === i ? { ...v, title: x.target.value } : v)) })} />
                  <Input aria-label={`Value ${i + 1} text`} className="h-11" value={val.body} maxLength={200} placeholder="One line about it" onChange={(x) => up("about", { ...c.about, values: c.about.values.map((v, k) => (k === i ? { ...v, body: x.target.value } : v)) })} />
                </div>
              </div>
            ))}
            {c.about.values.length < 6 && (
              <button type="button" onClick={() => up("about", { ...c.about, values: [...c.about.values, { title: "", body: "" }] })} className="inline-flex w-fit items-center gap-1.5 rounded-md border-2 border-dashed border-border px-3 py-1.5 text-sm font-bold hover:bg-muted">
                <Plus className="size-4" aria-hidden /> Add value
              </button>
            )}
          </fieldset>
        </Section>

        <Section title="FAQ" hint="Up to 20 questions. Order matters.">
          {c.faq.map((f, i) => (
            <div key={i} className="rounded-md border-2 border-border p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-sm font-bold">Question {i + 1}</span>
                <div className="flex gap-1">
                  <IconBtn label={`Move question ${i + 1} up`} disabled={i === 0} onClick={() => up("faq", move(c.faq, i, -1))}><ArrowUp /></IconBtn>
                  <IconBtn label={`Move question ${i + 1} down`} disabled={i === c.faq.length - 1} onClick={() => up("faq", move(c.faq, i, 1))}><ArrowDown /></IconBtn>
                  <IconBtn label={`Remove question ${i + 1}`} onClick={() => up("faq", c.faq.filter((_, k) => k !== i))}><Trash2 /></IconBtn>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Input aria-label={`Question ${i + 1}`} aria-invalid={e(`faq.${i}.q`) ? true : undefined} className="h-11" value={f.q} maxLength={160} placeholder="Question" onChange={(x) => up("faq", c.faq.map((q, k) => (k === i ? { ...q, q: x.target.value } : q)))} />
                <Textarea aria-label={`Answer ${i + 1}`} aria-invalid={e(`faq.${i}.a`) ? true : undefined} rows={3} className="min-h-20" value={f.a} maxLength={1200} placeholder="Answer" onChange={(x) => up("faq", c.faq.map((q, k) => (k === i ? { ...q, a: x.target.value } : q)))} />
              </div>
            </div>
          ))}
          {c.faq.length < 20 && (
            <button type="button" onClick={() => up("faq", [...c.faq, { q: "", a: "" }])} className="inline-flex w-fit items-center gap-1.5 rounded-md border-2 border-dashed border-border px-3 py-1.5 text-sm font-bold hover:bg-muted">
              <Plus className="size-4" aria-hidden /> Add question
            </button>
          )}
        </Section>

        <Section title="Instagram">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="c-ig-h" label="Handle" required error={e("instagram.handle")}>
              <Input {...fieldAria("c-ig-h", e("instagram.handle"))} value={c.instagram.handle} maxLength={40} onChange={(x) => up("instagram", { ...c.instagram, handle: x.target.value })} />
            </Field>
            <Field id="c-ig-u" label="Profile URL" required error={e("instagram.url")}>
              <Input {...fieldAria("c-ig-u", e("instagram.url"))} type="url" value={c.instagram.url} onChange={(x) => up("instagram", { ...c.instagram, url: x.target.value })} />
            </Field>
          </div>
          <Field id="c-ig-b" label="Blurb" required error={e("instagram.blurb")}>
            <Input {...fieldAria("c-ig-b", e("instagram.blurb"))} value={c.instagram.blurb} maxLength={200} onChange={(x) => up("instagram", { ...c.instagram, blurb: x.target.value })} />
          </Field>
        </Section>

        <Section title="Contact">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="c-ct-e" label="Email" required error={e("contact.email")}>
              <Input {...fieldAria("c-ct-e", e("contact.email"))} type="email" value={c.contact.email} maxLength={120} onChange={(x) => up("contact", { ...c.contact, email: x.target.value })} />
            </Field>
            <Field id="c-ct-p" label="Phone" error={e("contact.phone")}>
              <Input {...fieldAria("c-ct-p", e("contact.phone"))} type="tel" value={c.contact.phone} maxLength={30} onChange={(x) => up("contact", { ...c.contact, phone: x.target.value })} />
            </Field>
            <Field id="c-ct-c" label="City" required error={e("contact.city")}>
              <Input {...fieldAria("c-ct-c", e("contact.city"))} value={c.contact.city} maxLength={60} onChange={(x) => up("contact", { ...c.contact, city: x.target.value })} />
            </Field>
          </div>
        </Section>
      </div>

      <label className={cn("brutal-sm flex cursor-pointer items-start gap-3 p-4", c.isDemo ? "bg-warning-bg text-ink" : "bg-success-bg text-ink")}>
        <input type="checkbox" className="mt-1 size-5 accent-[var(--ink)]" checked={!c.isDemo} onChange={(x) => up("isDemo", !x.target.checked)} />
        <span>
          <span className="block font-bold">This is real content now</span>
          <span className="block text-sm">Tick once every section has real Chal Dod copy. It removes the demo banner in the admin panel.</span>
        </span>
      </label>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-border bg-background/95 px-4 py-3 backdrop-blur lg:left-[15.5rem]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 sm:px-2 lg:px-4">
          <p className="text-sm font-semibold text-muted-foreground" aria-live="polite">
            {Object.keys(errors).length ? <span className="text-danger">Fix {Object.keys(errors).length} field{Object.keys(errors).length === 1 ? "" : "s"}</span> : dirty ? "Unsaved changes" : "All changes saved"}
          </p>
          <Button type="submit" size="sm" loading={pending} disabled={!dirty}>
            {!pending && <Save aria-hidden />} Save content
          </Button>
        </div>
      </div>
    </form>
  );
}
