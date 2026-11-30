"use client";

import { useRouter } from "next/navigation";
import { Fragment, useState, useTransition } from "react";
import { CircleAlert, CircleCheck, CircleDashed, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, fieldAria } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { computePrice, type PriceBreakdown } from "@/lib/pricing";
import { formatINR, paiseToRupeeString, rupeesToPaise } from "@/lib/money";
import { toFeeSettings, type AppSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { saveSettingsAction } from "../_actions/settings";
import { run } from "../_lib/client";

type Integration = { name: string; value: string; ok: boolean; warn: boolean; hint: string };

/** Form state keeps raw strings; converted on preview/save. */
type S = {
  feeMode: "none" | "flat" | "percent";
  flat: string;
  per: "booking" | "attendee";
  percent: string;
  gstOn: boolean;
  gstRate: string;
  gstScope: "fees" | "all";
  payer: "user" | "club";
  gwRate: string;
  gwGst: string;
  supportEmail: string;
  supportPhone: string;
  gstin: string;
  showSpots: boolean;
};

const pctStr = (bps: number) => String(bps / 100);
const toBps = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) && v.trim() !== "" ? Math.round(n * 100) : NaN;
};

function fromSettings(s: AppSettings): S {
  const cf = s.convenienceFee;
  return {
    feeMode: cf.mode,
    flat: cf.mode === "flat" ? paiseToRupeeString(cf.flatPaise) : "20",
    per: cf.mode === "flat" ? cf.per : "booking",
    percent: cf.mode === "percent" ? pctStr(cf.percentBps) : "2",
    gstOn: s.gst.enabled,
    gstRate: pctStr(s.gst.rateBps),
    gstScope: s.gst.scope,
    payer: s.gateway.payer,
    gwRate: pctStr(s.gateway.rateBps),
    gwGst: pctStr(s.gateway.gstOnFeeBps),
    supportEmail: s.supportEmail,
    supportPhone: s.supportPhone,
    gstin: s.gstin,
    showSpots: s.showSpotsLeft,
  };
}

function toSettings(f: S): { value?: AppSettings; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  let flatPaise = 0;
  if (f.feeMode === "flat") {
    try {
      flatPaise = rupeesToPaise(f.flat);
    } catch {
      errors.flat = "Enter an amount like 20 or 19.50";
    }
  }
  const pct = toBps(f.percent);
  if (f.feeMode === "percent" && (!Number.isInteger(pct) || pct < 0 || pct > 5000)) errors.percent = "0–50%";
  const gst = toBps(f.gstRate);
  if (!Number.isInteger(gst) || gst < 0 || gst > 2800) errors.gstRate = "0–28%";
  const gw = toBps(f.gwRate);
  if (!Number.isInteger(gw) || gw < 0 || gw > 1000) errors.gwRate = "0–10%";
  const gwg = toBps(f.gwGst);
  if (!Number.isInteger(gwg) || gwg < 0 || gwg > 2800) errors.gwGst = "0–28%";
  if (!/^\S+@\S+\.\S+$/.test(f.supportEmail.trim())) errors.supportEmail = "Enter a valid email";
  if (Object.keys(errors).length) return { errors };
  return {
    errors,
    value: {
      convenienceFee: f.feeMode === "none" ? { mode: "none" } : f.feeMode === "flat" ? { mode: "flat", flatPaise, per: f.per } : { mode: "percent", percentBps: pct },
      gst: { enabled: f.gstOn, rateBps: gst, scope: f.gstScope },
      gateway: { payer: f.payer, rateBps: gw, gstOnFeeBps: gwg },
      supportEmail: f.supportEmail.trim(),
      supportPhone: f.supportPhone.trim(),
      gstin: f.gstin.trim().toUpperCase(),
      showSpotsLeft: f.showSpots,
    },
  };
}

const SAMPLE = [
  { categoryId: "5k", name: "5K", unitPricePaise: 39900, quantity: 2 },
  { categoryId: "3k", name: "3K", unitPricePaise: 29900, quantity: 1 },
];

function Breakdown({ p, payer }: { p: PriceBreakdown; payer: "user" | "club" }) {
  const row = (label: string, v: number, cls?: string, neg?: boolean) => (
    <tr className={cls}>
      <th scope="row" className="py-1.5 text-left font-normal">{label}</th>
      <td className="py-1.5 text-right tabular-nums">{neg ? "−" : ""}{formatINR(v)}</td>
    </tr>
  );
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Sample price breakdown</caption>
      <tbody>
        {p.lines.map((l) => <Fragment key={l.categoryId}>{row(`${l.quantity} × ${l.name} @ ${formatINR(l.unitPricePaise)}`, l.lineTotalPaise)}</Fragment>)}
        {row("Subtotal", p.subtotalPaise, "border-t border-border")}
        {p.convenienceFeePaise > 0 && row("Convenience fee", p.convenienceFeePaise)}
        {p.gstPaise > 0 && row("GST", p.gstPaise)}
        {p.gatewayFeePaise > 0 && row("Payment gateway fee", p.gatewayFeePaise)}
        {row("Attendee pays", p.totalPaise, "border-t-2 border-border text-base font-bold")}
        {row(`Razorpay deducts (est.)${payer === "club" ? ", club absorbs" : ""}`, p.estimatedGatewayCostPaise, "text-muted-foreground", true)}
        {row("Club receives", p.netToClubPaise, "font-bold")}
      </tbody>
    </table>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="brutal-sm bg-card p-4 sm:p-5">
      <h2 className="mb-4 text-3xl">{title}</h2>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

function Seg<T extends string>({ name, value, options, onChange, label }: { name: string; value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-bold uppercase tracking-wide">{label}</legend>
      <div className="inline-flex flex-wrap rounded-md border border-border p-0.5">
        {options.map((o) => (
          <label key={o.v} className={cn("cursor-pointer rounded px-3 py-1.5 text-sm font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring", value === o.v ? "bg-volt text-ink" : "hover:bg-muted")}>
            <input type="radio" name={name} value={o.v} checked={value === o.v} onChange={() => onChange(o.v)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SettingsForm({ initial, integrations }: { initial: AppSettings; integrations: Integration[] }) {
  const router = useRouter();
  const [f, setF] = useState(() => fromSettings(initial));
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const set = (p: Partial<S>) => setF((x) => ({ ...x, ...p }));
  const { value, errors: localErrors } = toSettings(f);
  const errors = { ...serverErrors, ...localErrors };
  let preview: PriceBreakdown | null = null;
  try {
    preview = value ? computePrice(SAMPLE, toFeeSettings(value)) : null;
  } catch {
    preview = null;
  }
  const dirty = JSON.stringify(f) !== JSON.stringify(fromSettings(initial));

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!value) return;
        start(async () => {
          const r = await run(saveSettingsAction(value));
          setServerErrors(r.ok ? {} : (r.fieldErrors ?? {}));
          if (r.ok) router.refresh();
        });
      }}
    >
      <div className="grid gap-5 xl:grid-cols-[1fr_24rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <Section title="Convenience fee">
            <Seg name="feeMode" label="Charge" value={f.feeMode} onChange={(v) => set({ feeMode: v })} options={[{ v: "none", label: "None" }, { v: "flat", label: "Flat ₹" }, { v: "percent", label: "Percent" }]} />
            {f.feeMode === "flat" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="s-flat" label="Amount (₹)" required error={errors.flat}>
                  <Input {...fieldAria("s-flat", errors.flat)} inputMode="decimal" value={f.flat} onChange={(e) => set({ flat: e.target.value })} />
                </Field>
                <Field id="s-per" label="Charged per" required>
                  <Select id="s-per" value={f.per} onChange={(e) => set({ per: e.target.value as S["per"] })}>
                    <option value="booking">Booking</option>
                    <option value="attendee">Attendee</option>
                  </Select>
                </Field>
              </div>
            )}
            {f.feeMode === "percent" && (
              <Field id="s-pct" label="Percent of ticket subtotal" required error={errors.percent} className="max-w-xs">
                <Input {...fieldAria("s-pct", errors.percent)} inputMode="decimal" value={f.percent} onChange={(e) => set({ percent: e.target.value })} />
              </Field>
            )}
          </Section>

          <Section title="Public site">
            <div className="flex items-start gap-3">
              <Switch id="s-spots" checked={f.showSpots} onCheckedChange={(v) => set({ showSpots: v })} />
              <label htmlFor="s-spots">
                <span className="block font-semibold">Show spots left to runners</span>
                <span className="block text-sm text-muted-foreground">When off, the site hides seat counts and fill bars. &quot;Sold out&quot; and &quot;Selling fast&quot; still show.</span>
              </label>
            </div>
          </Section>

          <Section title="GST">
            <div className="flex items-center gap-3">
              <Switch id="s-gst" checked={f.gstOn} onCheckedChange={(v) => set({ gstOn: v })} />
              <label htmlFor="s-gst" className="font-semibold">Charge GST</label>
            </div>
            {f.gstOn && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="s-gstrate" label="GST rate (%)" required error={errors.gstRate}>
                  <Input {...fieldAria("s-gstrate", errors.gstRate)} inputMode="decimal" value={f.gstRate} onChange={(e) => set({ gstRate: e.target.value })} />
                </Field>
                <Field id="s-gstscope" label="Applies to" required>
                  <Select id="s-gstscope" value={f.gstScope} onChange={(e) => set({ gstScope: e.target.value as S["gstScope"] })}>
                    <option value="fees">Convenience fee only</option>
                    <option value="all">Tickets + fee</option>
                  </Select>
                </Field>
              </div>
            )}
            <Field id="s-gstin" label="GSTIN" error={errors.gstin}>
              <Input {...fieldAria("s-gstin", errors.gstin)} value={f.gstin} maxLength={20} onChange={(e) => set({ gstin: e.target.value })} className="max-w-sm font-mono uppercase" />
            </Field>
          </Section>

          <Section title="Payment gateway fee">
            <Seg name="payer" label="Who pays Razorpay's fee" value={f.payer} onChange={(v) => set({ payer: v })} options={[{ v: "club", label: "Club absorbs it" }, { v: "user", label: "Attendee pays it" }]} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="s-gwrate" label="Gateway rate (%)" required error={errors.gwRate} help="Razorpay standard is 2%.">
                <Input {...fieldAria("s-gwrate", errors.gwRate, true)} inputMode="decimal" value={f.gwRate} onChange={(e) => set({ gwRate: e.target.value })} />
              </Field>
              <Field id="s-gwgst" label="GST on gateway fee (%)" required error={errors.gwGst} help="18% in India.">
                <Input {...fieldAria("s-gwgst", errors.gwGst, true)} inputMode="decimal" value={f.gwGst} onChange={(e) => set({ gwGst: e.target.value })} />
              </Field>
            </div>
          </Section>

          <Section title="Support contact">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="s-email" label="Support email" required error={errors.supportEmail}>
                <Input {...fieldAria("s-email", errors.supportEmail)} type="email" value={f.supportEmail} onChange={(e) => set({ supportEmail: e.target.value })} />
              </Field>
              <Field id="s-phone" label="Support phone" error={errors.supportPhone}>
                <Input {...fieldAria("s-phone", errors.supportPhone)} type="tel" maxLength={20} value={f.supportPhone} onChange={(e) => set({ supportPhone: e.target.value })} />
              </Field>
            </div>
          </Section>
        </div>

        <div className="flex min-w-0 flex-col gap-5 xl:sticky xl:top-4 xl:self-start">
          <section aria-labelledby="prev-h" className="brutal bg-card p-4 sm:p-5">
            <h2 id="prev-h" className="text-3xl">Live preview</h2>
            <p className="mb-3 text-sm text-muted-foreground">Sample booking: 2 × ₹399 + 1 × ₹299</p>
            {preview ? <Breakdown p={preview} payer={f.payer} /> : <p className="text-sm text-danger">Fix the highlighted values to see the preview.</p>}
          </section>
          <Button type="submit" loading={pending} disabled={!dirty || !value}>
            {!pending && <Save aria-hidden />} Save settings
          </Button>

          <section aria-labelledby="int-h" className="brutal-sm bg-card p-4 sm:p-5">
            <h2 id="int-h" className="mb-3 text-3xl">Integrations</h2>
            <ul className="flex flex-col gap-3">
              {integrations.map((i) => (
                <li key={i.name} className="text-sm">
                  <p className="flex items-center gap-2 font-semibold">
                    {i.ok ? <CircleCheck className="size-4 text-success" aria-hidden /> : i.warn ? <CircleAlert className="size-4 text-danger" aria-hidden /> : <CircleDashed className="size-4 text-muted-foreground" aria-hidden />}
                    {i.name}: <span className="font-normal">{i.value}</span>
                    {i.warn && <span className="text-danger">(missing keys)</span>}
                  </p>
                  <p className="mt-0.5 pl-6 font-mono text-xs text-muted-foreground">{i.hint}</p>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">Change these with environment variables on your host, then redeploy.</p>
          </section>
        </div>
      </div>
    </form>
  );
}
