import type { Metadata } from "next";
import { requirePageRole } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { getSettings } from "@/lib/services/settings";
import { PageHeader } from "../../_components/page-header";
import { SettingsForm } from "../../_components/settings-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requirePageRole("admin");
  const settings = await getSettings();
  const integrations = [
    {
      name: "Payments",
      value: env.paymentProvider === "razorpay" ? "Razorpay" : "Mock gateway (no real money)",
      ok: env.paymentProvider === "razorpay" && !!env.razorpay.keyId && !!env.razorpay.keySecret && !!env.razorpay.webhookSecret,
      warn: env.paymentProvider === "razorpay" && (!env.razorpay.keyId || !env.razorpay.keySecret || !env.razorpay.webhookSecret),
      hint: "PAYMENT_PROVIDER=razorpay + RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET",
    },
    {
      name: "Email",
      value: env.emailProvider === "resend" ? "Resend" : "Outbox only (not delivered)",
      ok: env.emailProvider === "resend" && !!env.resendApiKey,
      warn: env.emailProvider === "resend" && !env.resendApiKey,
      hint: "EMAIL_PROVIDER=resend + RESEND_API_KEY, EMAIL_FROM",
    },
    {
      name: "Storage",
      value: env.storageProvider === "supabase" ? `Supabase (${env.supabase.bucket})` : "Local disk",
      ok: env.storageProvider === "supabase" && !!env.supabase.url && !!env.supabase.serviceRoleKey,
      warn: env.storageProvider === "supabase" && (!env.supabase.url || !env.supabase.serviceRoleKey),
      hint: "STORAGE_PROVIDER=supabase + SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_BUCKET (public). Local disk is lost on redeploy unless UPLOAD_DIR is on a persistent disk.",
    },
    {
      name: "Database",
      value: env.databaseUrl ? "Postgres" : "Embedded PGlite",
      ok: !!env.databaseUrl,
      warn: false,
      hint: "DATABASE_URL=postgres://… (Render / Supabase). Unset uses PGlite in PGLITE_DIR.",
    },
  ];
  return (
    <>
      <PageHeader title="Settings" kicker="Fees, taxes and integrations" />
      <SettingsForm initial={settings} integrations={integrations} />
    </>
  );
}
