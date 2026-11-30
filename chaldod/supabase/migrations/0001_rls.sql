-- Row Level Security on every table.
--
-- Access model: the browser NEVER talks to Postgres directly. All reads/writes go
-- through Next.js server code, which connects as the database owner (or the Supabase
-- service role) and enforces roles itself (proxy.ts + requireRole() in every server
-- action / route handler).
--
-- Enabling RLS with NO policies means any other role (e.g. Supabase's `anon` and
-- `authenticated` roles used by the public anon key) gets zero rows from every table.
-- That is the safest default: leaking the anon key exposes nothing.
-- The owner/service role bypasses RLS, so this is harmless on plain Postgres / PGlite too.
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "run_categories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "event_form_schemas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "bookings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "attendees" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "payments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "webhook_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "checkins" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "volunteer_assignments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "site_content" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gallery_images" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "audit_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "email_outbox" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Single settings row only.
ALTER TABLE "settings" ADD CONSTRAINT "settings_singleton" CHECK ("id" = 1);--> statement-breakpoint
-- Public, non-PII read access for Supabase clients that might use the anon key later
-- (e.g. Supabase Realtime on the admin dashboard is NOT used; we poll server-side).
-- Intentionally no policies on bookings/attendees/payments/profiles.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'CREATE POLICY "public read published events" ON "events" FOR SELECT TO anon USING (status IN (''published'',''closed'',''completed''))';
    EXECUTE 'CREATE POLICY "public read categories" ON "run_categories" FOR SELECT TO anon USING (true)';
    EXECUTE 'CREATE POLICY "public read gallery" ON "gallery_images" FOR SELECT TO anon USING (true)';
    EXECUTE 'CREATE POLICY "public read site content" ON "site_content" FOR SELECT TO anon USING (true)';
  END IF;
END $$;
