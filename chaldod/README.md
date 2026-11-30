# Chal Dod (ચલ દોડ)

Event booking for **Chal Dod**, Vadodara's social run club ([@chal.dod](https://www.instagram.com/chal.dod/), est. 2026).
Runners pick a run, book for themselves and their crew, pay with UPI / card / netbanking through Razorpay,
and get one QR ticket for the whole group. Volunteers scan that QR at the start line.

- **Public site**: landing page, upcoming and past runs, event pages, multi-attendee booking with a
  15-minute seat hold, ticket page with QR, calendar file and shareable ticket image, "Find my booking".
- **Admin** (`/admin`): events, run categories (3K / 5K / 10K ...), capacities and prices, a
  drag-and-drop booking form builder, attendees and CSV export, refunds and review flags, landing-page
  content, gallery, fee and GST settings, volunteers and scanner PINs, email outbox, live dashboard.
- **Scanner** (`/scan`): phone-camera QR check-in for volunteers (account or per-event PIN), manual
  search by name or booking ID, partial group check-in, live check-in counter.
- **Legal pages** Razorpay needs before activation: `/terms`, `/privacy`, `/refunds`, `/contact`.

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, server actions, `src/proxy.ts` instead of middleware), React 19, TypeScript |
| Styling | Tailwind CSS v4, Radix UI primitives, lucide icons, Bebas Neue / Source Sans 3 / Anek Gujarati |
| Data | Drizzle ORM on Postgres: PGlite (embedded) locally, any Postgres in production |
| Payments | Razorpay Orders API + Standard Checkout, or the built-in mock gateway |
| Email | React Email templates, sent via Resend or kept in a database outbox |
| Auth | Email + bcrypt password for staff, JWT session cookie (`jose`), roles `admin` / `volunteer` |
| Tests | Vitest (pricing, money, signatures, QR tokens, form schema), Playwright for end-to-end |

## Architecture

Every external dependency sits behind a small adapter chosen by an environment variable
(see `src/lib/env.ts`), so the whole app runs locally with zero accounts and switches to real
services one variable at a time.

```text
                    ┌──────────── Next.js (App Router) ─────────────┐
 browser ──HTTPS──▶ │ src/proxy.ts      role gate for /admin, /scan │
                    │ pages + server actions + route handlers       │
                    │   └─ src/lib/services/*  (bookings, events…)  │
                    └──────┬───────────┬────────────┬───────────┬───┘
                           │           │            │           │
                    DATABASE_URL  PAYMENT_PROVIDER EMAIL_PROVIDER STORAGE_PROVIDER
                     unset│set     mock│razorpay   outbox│resend  local│supabase
                    PGlite│Postgres  mock│Razorpay  DB    │Resend  disk │Supabase Storage
```

| Adapter | Default (local) | Production | Code |
| --- | --- | --- | --- |
| Database | **PGlite**: real Postgres compiled to WASM, stored in `PGLITE_DIR` (`.data/pglite`) | **Postgres** via `postgres-js` when `DATABASE_URL` is set (Render, Supabase) | `src/lib/db/index.ts` |
| Payments | **mock**: Razorpay-shaped orders, HMAC-signed callbacks and webhooks, checkout at `/pay/mock/<orderId>` | **razorpay**: real Orders API + Checkout | `src/lib/payments/provider.ts` |
| Email | **outbox**: stored in `email_outbox`, viewable at `/admin/outbox` | **resend** | `src/lib/email/outbox.ts` |
| Storage | **local**: files in `UPLOAD_DIR`, served by `/api/media/...` | **supabase**: public bucket on the Supabase CDN | `src/lib/storage.ts` |

Migrations live in `supabase/migrations` and run automatically on boot for both drivers.
`src/lib/db/bootstrap.ts` then creates the settings row, the landing-page content, the first admin
(from `ADMIN_EMAIL` / `ADMIN_PASSWORD`) and, unless `SEED_DEMO=0`, the seed events on an empty database.

## Local setup

Requirements: **Node 22** (npm 10). No database, Razorpay or email account needed.

```bash
cd chaldod
npm ci
npm run dev          # http://localhost:3000
```

- Optional: `cp .env.example .env.local` and adjust. Every variable has a safe dev default.
- **Admin**: open http://localhost:3000/admin/login and sign in with
  `admin@chaldod.test` / `chaldod-admin-123`. These defaults exist **in development only**;
  in production the first admin comes from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
- **Seed data**: an empty database is filled with events taken from @chal.dod Instagram posts
  (details marked VERIFY or PLACEHOLDER must be checked, see [TODO-assets.md](./TODO-assets.md)).
  Delete `.data/pglite` to start again from a clean database.
- **Emails** are not sent in dev; read them at `/admin/outbox`.

### Mock payments

With `PAYMENT_PROVIDER=mock` (the default), "Pay" opens a test checkout at `/pay/mock/<orderId>`
clearly marked TEST MODE. It signs every response with the same HMAC scheme as Razorpay, so the
production verification code runs unchanged. Buttons on that page simulate:

| Button | What happens | Expected result |
| --- | --- | --- |
| **Pay** | signed `payment.captured` webhook, then the signed checkout response is posted to `/api/payments/verify` | confirmed, ticket page opens |
| **Fail payment** | signed `payment.failed` webhook | booking `failed`, seat hold kept, attendee sent back to retry |
| **Pay, then close the tab** | webhook only, the browser never returns | confirmed anyway by the webhook; ticket arrives by email |
| **Pay, webhook delayed** | checkout callback only, no webhook | confirmed by the verified callback; a late webhook is a no-op |
| **Captured amount mismatch** | webhook reports ₹1 less than the order | **never confirmed**: status `paid`, flagged for review in admin |
| **Cancel** | closes checkout | back to the booking form, hold still running |

The mock gateway refuses to run unless `PAYMENT_PROVIDER=mock`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | dev server with hot reload (`-p 3001` to change the port) |
| `npm run build` | production build |
| `npm run start` | serve the production build (`-- -H 0.0.0.0 -p $PORT` on a host) |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests (`src/**/*.test.ts`) |
| `npx playwright test` | end-to-end tests (no `test:e2e` script yet; run `npx playwright install chromium` once) |

Useful variables for test runs: `PGLITE_DIR=memory://` (throwaway DB), `DISABLE_RATE_LIMIT=1`.

## Booking and payment flow

```text
  attendee submits form (Idempotency-Key from the browser)
        │  server validates every field against the event's form schema,
        │  computes the price from DB prices only, holds seats atomically
        ▼
   ┌─────────┐  payment.failed   ┌────────┐
   │ pending │ ────────────────▶ │ failed │ ── retry (same hold, new order) ─┐
   └─────────┘ ◀──────────────────────────────────────────────────────────────┘
        │   │
        │   └── 15-min hold passes (cron or check-on-read) ──▶ expired (seats released)
        │
        │  payment.captured / order.paid webhook   ← source of truth
        │  or verified checkout callback (/api/payments/verify)
        ▼
   ┌──────┐  amount == order amount   ┌───────────┐  admin refund  ┌──────────┐
   │ paid │ ────────────────────────▶ │ confirmed │ ─────────────▶ │ refunded │
   └──────┘   seats held → sold,      └───────────┘  seats back    └──────────┘
      │        email + QR sent                         on sale
      └── amount mismatch / paid after hold expired with no seats left /
          duplicate payment  ──▶ stays "paid" + review flag (never auto-confirmed)

  pending/failed can also be cancelled by an admin (hold released).
```

- **Seat hold**: creating a booking reserves seats (`seats_held`) for `HOLD_MINUTES` (15) with
  conditional `UPDATE ... WHERE held + sold + q <= capacity`, so two people can never buy the last seat.
  Expired holds are released on every event read, on booking creation and by `/api/cron/tick`.
- **Webhook is the source of truth**: `POST /api/webhooks/razorpay` verifies `X-Razorpay-Signature`
  (HMAC-SHA256 of the raw body). The browser callback `POST /api/payments/verify` verifies
  `HMAC(key_secret, order_id|payment_id)`. Both call the same `confirmBookingTx()` under a row lock,
  so they can race safely. A payment that lands after the hold expired is confirmed only if seats
  are still free, otherwise it is flagged for a refund.
- **Idempotency**: the same `idempotencyKey` returns the same booking (double clicks, back button);
  open orders are reused for retries; each webhook event id is stored once in `webhook_events`
  (duplicates are acknowledged and ignored); a second payment for the same order is flagged, never dropped.
- **Refunds** are issued in the Razorpay Dashboard, then marked **Refunded** on the booking in `/admin`.

## Money rules

All amounts are **integers in paise** (₹1 = 100 paise); rates are integer **basis points**
(1% = 100 bps). See `src/lib/money.ts` and `src/lib/pricing.ts`, the only place a total is computed.

1. `subtotal = Σ unit price × quantity`
2. convenience fee: none, flat (per booking or per attendee) or a percentage of the subtotal
3. GST on the fee only (`scope = fees`) or on subtotal + fee (`scope = all`)
4. gateway fee, only if the attendee pays it, **grossed up** so the club nets the pre-gateway amount:
   `effectiveBps = rateBps + round_half_up(rateBps × gstOnFeeBps / 10000)` and
   `total = smallest T with T − round_half_up(T × effectiveBps / 10000) ≥ pre`
   (start at `ceil(pre × 10000 / (10000 − effectiveBps))`, step down at most 1 paisa)
5. `total = subtotal + fee + GST + gateway fee`

Every percentage is rounded **half-up per component** when that component is computed; running
totals are never rounded. The browser never sends prices: the server recomputes from the database.
Fee, GST and gateway settings are edited in `/admin/settings`.

## QR tickets and scanner rules

- QR payload: `CHALDOD:v1:<bookingCode>.<sig>` where the code looks like `CHD-XXXXXX` and
  `sig = base64url(HMAC-SHA256(QR_SECRET, "v1:" + bookingCode))`. One QR covers the whole group.
- The scanner sends the raw string to the server, which checks the format and signature before
  touching the database. Results: **valid**, **already checked in**, or **invalid** with a reason:
  not a Chal Dod QR, failed signature, unknown booking, ticket for a different event, or booking not
  confirmed (pending, under review, failed, expired, refunded, cancelled).
- Volunteers can check in the whole group or selected attendees; every check-in records who and when.
  Volunteers only see events they are assigned to (or the event of their PIN); admins see all.
- Private ticket links use a separate `TICKET_SECRET` token, so knowing a booking code alone does
  not open someone else's ticket.

## Security notes

- **Roles are enforced twice**: `src/proxy.ts` gates `/admin` (admin only) and `/scan` (signed in),
  and every server action and route handler calls `requireRole()` itself. Hidden UI is never the only check.
- **RLS is enabled on every table** (`supabase/migrations/0001_rls.sql`) with no policies for
  bookings, attendees, payments or profiles. The browser never talks to Postgres; if a Supabase anon
  key ever leaks it reads nothing personal.
- **Secrets are server-only** (`import "server-only"` in `src/lib/env.ts`); production refuses to
  boot with missing or short secrets. Only `NEXT_PUBLIC_*` values could reach the browser, and none hold secrets.
- **Rate limits** (in-memory, per instance) on admin login, volunteer login, booking lookup,
  booking/payment APIs and the scanner.
- **CSV exports** prefix cells starting with `= + - @`, tab or CR with `'` to block formula injection.
- Uploads are accepted by magic bytes only (JPEG, PNG, WebP, AVIF, max 8 MB).
- Security headers (`nosniff`, `SAMEORIGIN`, strict referrer, camera only for the scanner) are set in
  `next.config.ts`; staff pages are `noindex`.

## Deploy to Render

The repo ships a Blueprint (`render.yaml`) with a free web service and a free Postgres database in
Singapore. Read the free-tier notes at the top of that file first.

1. Push this repository to GitHub (the app lives in the `chaldod/` folder; the Blueprint sets `rootDir`).
2. In Render: **New → Blueprint**, connect GitHub and pick the repository.
3. Render shows the resources from `render.yaml`. Fill in the prompted values:
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: your first admin login (use a long password).
   - `APP_URL`: leave it for now if you do not know the URL yet (see step 6); the other
     "for later" values (Razorpay, Resend, Supabase) can also stay empty.
4. Click **Apply**. Render creates `chaldod-db`, generates every secret, runs
   `npm ci --include=dev && npm run build` and starts the app. The first build takes a few minutes;
   the service is live when `/api/health` returns `{"ok":true,...}`.
5. Open `https://<your-service>.onrender.com/admin/login` and sign in with the admin you entered.
   Migrations and seed events were created automatically on first boot.
6. In the service's **Environment** tab set `APP_URL=https://<your-service>.onrender.com`
   (or your custom domain later) and save; Render redeploys.
7. Set up the [cron ping](#cron) and, when ready, [Razorpay](#razorpay) and [Resend](#resend).

## Switching to Supabase

Use Supabase for a database that does not expire and for persistent image uploads.

1. Create a project at [supabase.com](https://supabase.com) (region: Mumbai `ap-south-1` is closest).
2. **Database**: Project → **Connect** → copy the **Session pooler** connection string (port 5432),
   or the direct connection string if your host supports IPv6. Replace `[YOUR-PASSWORD]`.
3. Set it as `DATABASE_URL` on Render (replacing the `fromDatabase` value) and redeploy.
   **Migrations run automatically on boot**, including RLS. On an empty database the first admin and
   seed events are created again; to keep existing data, `pg_dump` from Render and restore into Supabase first.
   (The transaction pooler on port 6543 also works; prepared statements are switched off for it automatically.)
4. **Storage (optional, recommended on Render)**: Storage → New bucket `media`, **Public bucket** on.
   Then set:
   - `STORAGE_PROVIDER=supabase`
   - `SUPABASE_URL=https://<project-ref>.supabase.co`
   - `SUPABASE_SERVICE_ROLE_KEY=<service_role key>` (Settings → API; server-only, never share it)
   - `SUPABASE_BUCKET=media` (default)

## Razorpay

1. Create a Razorpay account and switch the Dashboard to **Test mode**.
2. **Account & Settings → API Keys → Generate test key**. Set on Render:
   `PAYMENT_PROVIDER=razorpay`, `RAZORPAY_KEY_ID=rzp_test_...`, `RAZORPAY_KEY_SECRET=...`.
3. **Account & Settings → Webhooks → Add new webhook**:
   - URL: `https://<your-domain>/api/webhooks/razorpay`
   - Secret: generate one (`openssl rand -base64 32`) and set the same value as `RAZORPAY_WEBHOOK_SECRET`
   - Active events: `payment.captured`, `payment.failed`, `order.paid`
4. **Account & Settings → Payment capture**: enable **automatic capture** so payments do not sit in
   "authorized". Bookings are confirmed on capture only.
5. Book a run with Razorpay's test UPI / card details and watch it confirm. The webhook confirms the
   booking even if you close the tab after paying.

**Local webhook testing**: run `npm run dev`, then `ngrok http 3000`, and add a test-mode webhook
pointing at `https://<id>.ngrok-free.app/api/webhooks/razorpay` (set `APP_URL` to the ngrok URL too).

### Go-live checklist

- [ ] Razorpay **KYC complete** and the account activated for live payments.
- [ ] Switch to **live keys** (`rzp_live_...`) in `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`.
- [ ] Create a **live-mode webhook** (same URL and events) with a new secret in `RAZORPAY_WEBHOOK_SECRET`.
- [ ] Auto-capture enabled in live mode.
- [ ] `/terms`, `/privacy`, `/refunds` and `/contact` **reviewed by a lawyer** and the "Draft" notes removed.
- [ ] **Test a ₹1 event** end to end with a real payment, then refund it from the Razorpay Dashboard
      and mark it refunded in `/admin`.
- [ ] **GST settings** (and GSTIN if registered) set in `/admin/settings`; convenience fee and
      who pays the gateway fee decided.
- [ ] A **real support email** (and phone) set in `/admin/settings` and `/admin/content`.
- [ ] Resend domain verified and `EMAIL_PROVIDER=resend` (below).
- [ ] `SEED_DEMO=0` and any placeholder events removed or replaced.

## Resend

1. Create an account at [resend.com](https://resend.com) and **add your domain** (e.g. `chaldod.in`).
2. Add the DNS records Resend shows (SPF `TXT`, DKIM `TXT`/`CNAME`, optionally DMARC) at your DNS
   provider and wait for the domain to show **Verified**.
3. Create an API key with sending access. Set on Render:
   `EMAIL_PROVIDER=resend`, `RESEND_API_KEY=re_...`, `EMAIL_FROM="Chal Dod <tickets@chaldod.in>"`.
4. Book a test run and check the inbox (and spam folder). Failed sends stay in the outbox and are
   retried by the cron tick.

## Cron

`/api/cron/tick` releases expired seat holds, re-queues missing confirmation emails and retries the
email outbox. It accepts `GET` or `POST` with `Authorization: Bearer <CRON_SECRET>`.

```bash
curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://<your-domain>/api/cron/tick
```

Run it **every 5 minutes** with any of:

- a free external scheduler such as cron-job.org or a GitHub Actions `schedule` workflow
  (add the header; if a tool cannot send headers, `?key=<CRON_SECRET>` also works),
- a Render Cron Job (paid) running the `curl` above.

On the free plan this ping also keeps the service awake. Copy `CRON_SECRET` from the service's
Environment tab on Render.

## Creating more admins

- **Bootstrap**: on an **empty** database (no admin yet), `ADMIN_EMAIL` / `ADMIN_PASSWORD` create the first admin.
- **SQL**: generate a bcrypt hash, then insert a profile (works on Render Postgres or Supabase):

  ```bash
  node -e "console.log(require('bcryptjs').hashSync(process.argv[1], 10))" 'a-long-password'
  ```

  ```sql
  INSERT INTO profiles (email, name, password_hash, role)
  VALUES ('someone@example.com', 'Their Name', '$2b$10$...hash...', 'admin');
  ```

  Use `role = 'volunteer'` for scanner-only accounts (volunteers are assigned to events in `/admin`).
  Emails are stored in lowercase. Set `active = false` to disable an account.

## What still needs your input

Logo and photos in full resolution, the club story, verification of seeded event details and stats,
contact details, a legal review, Razorpay KYC and live keys, the Resend domain and GSTIN: see
**[TODO-assets.md](./TODO-assets.md)** for the full checklist.
