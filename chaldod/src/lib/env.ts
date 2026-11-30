import "server-only";

/**
 * Central server config. Every integration is swappable by env var:
 *   DATABASE_URL       unset → embedded Postgres (PGlite) in PGLITE_DIR; set → any Postgres (Render, Supabase)
 *   PAYMENT_PROVIDER   mock (default, no real money) | razorpay
 *   EMAIL_PROVIDER     outbox (default, stored + viewable in admin) | resend
 *   STORAGE_PROVIDER   local (default) | supabase
 */

const isProd = process.env.NODE_ENV === "production";

function secret(name: string, devFallback: string): string {
  const v = process.env[name];
  if (v && v.length >= 16) return v;
  if (isProd && process.env.ALLOW_INSECURE_DEV_SECRETS !== "1" && process.env.NEXT_PHASE !== "phase-production-build") {
    throw new Error(`${name} must be set (min 16 chars) in production`);
  }
  return devFallback;
}

export const env = {
  isProd,
  appUrl: (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000").replace(/\/$/, ""),

  databaseUrl: process.env.DATABASE_URL || undefined,
  pgliteDir: process.env.PGLITE_DIR ?? ".data/pglite",

  get sessionSecret() { return secret("SESSION_SECRET", "dev-session-secret-change-me-please"); },
  get qrSecret() { return secret("QR_SECRET", "dev-qr-secret-change-me-please!!"); },
  get ticketSecret() { return secret("TICKET_SECRET", "dev-ticket-secret-change-me-please"); },
  get cronSecret() { return process.env.CRON_SECRET ?? "dev-cron-secret"; },

  paymentProvider: (process.env.PAYMENT_PROVIDER ?? "mock") as "mock" | "razorpay",
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID ?? "",
    keySecret: process.env.RAZORPAY_KEY_SECRET ?? "",
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ?? "",
  },
  mockPayments: {
    keyId: "rzp_mock_chaldod",
    get keySecret() { return secret("MOCK_PAYMENT_SECRET", "dev-mock-payment-secret-123456"); },
    get webhookSecret() { return secret("MOCK_WEBHOOK_SECRET", "dev-mock-webhook-secret-123456"); },
  },

  emailProvider: (process.env.EMAIL_PROVIDER ?? "outbox") as "outbox" | "resend",
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  emailFrom: process.env.EMAIL_FROM ?? "Chal Dod <tickets@chaldod.example>",
  supportEmail: process.env.SUPPORT_EMAIL ?? "hello@chaldod.example",

  storageProvider: (process.env.STORAGE_PROVIDER ?? "local") as "local" | "supabase",
  uploadDir: process.env.UPLOAD_DIR ?? ".data/uploads",
  supabase: {
    url: process.env.SUPABASE_URL ?? "",
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
    bucket: process.env.SUPABASE_BUCKET ?? "media",
  },

  bootstrapAdmin: {
    email: process.env.ADMIN_EMAIL ?? (isProd ? "" : "admin@chaldod.test"),
    password: process.env.ADMIN_PASSWORD ?? (isProd ? "" : "chaldod-admin-123"),
  },
  holdMinutes: Number(process.env.HOLD_MINUTES ?? 15),
  seedDemo: process.env.SEED_DEMO !== "0",
};
