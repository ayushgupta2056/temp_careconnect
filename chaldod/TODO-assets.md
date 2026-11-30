# What we still need from Chal Dod

Everything below is either a stand-in or unverified. Tick items off as they are supplied or confirmed.

## Brand assets

- [ ] **Original high-resolution logo** (SVG or PNG at 1024px+ with a transparent background).
      The current `public/brand/logo.png` was cropped from an Instagram screen recording and is only 472px.
- [ ] **Favicon / app icon** made from that logo. `src/app/icon.png` (512px) and `src/app/apple-icon.png`
      (180px) are currently resized from the 472px crop; regenerate them from the original.
- [ ] **Real high-resolution event photos.** Everything in `public/brand/photos/*.jpg` was cropped from the
      screen recording at 720px. Replace with the original photos (2000px+ on the long edge) and confirm
      everyone pictured is fine with appearing on the site.

## Copy

- [ ] **The club story** for `public/brand/about.md` (how Chal Dod started, who runs, what a run day is like).
      The About text on the landing page is a placeholder until then (edit in `/admin/content`).
- [ ] **Stats** shown on the landing page: "5,000+ runners" and "300+ girls at a single run" were taken from an
      Instagram post. Confirm the numbers (and wording) or send the correct ones.

## Seeded events (edit in `/admin/events`)

- [ ] **Beer Run with 1331 Social** ("3KMS Before Mugs"): 13 Dec 2026, 6:30 to 8:30 AM, ₹200, limited to 400.
      Taken from an Instagram post. Confirm the **venue name, full address and Google Maps link**, the price,
      the capacity and what is included. Also confirm the "beer party" complies with the Gujarat Prohibition
      Act (e.g. non-alcoholic beer or a permitted venue) and the stated age limit.
- [ ] **Medal Run**: the **date and prices are PLACEHOLDERS**. Send the real date, venue, distances and prices.
- [ ] Past runs (Molten Cookie Run, Our First 10K, Run for Unity, Dosa Run): confirm dates, partners and venues,
      and send photos for each.
- [ ] Once real events are in, set `SEED_DEMO=0` on Render.

## Contact and support

- [ ] **Public contact email and phone** for the footer and `/contact` (`/admin/content`).
- [ ] **Support email** for booking help and refunds, and a support phone if any (`/admin/settings`).
- [ ] A **grievance contact** (name + email) for the privacy policy, and a postal address for `/contact`
      (Razorpay checks that the contact page has one).
- [ ] The **legal name** of whoever runs the club (individual, partnership, LLP or company): it must match the
      Razorpay account and should appear in the terms.

## Legal and payments

- [ ] **Legal review by a lawyer** of `/terms`, `/privacy`, `/refunds` and `/contact` (drafts), then remove the
      "Draft" notes. Confirm the cancellation window (currently 48 hours) and refund deductions.
- [ ] **Razorpay**: KYC documents submitted and approved, account activated, **live API keys** and a live
      webhook secret (README → Razorpay → Go-live checklist).
- [ ] **GSTIN**, if registered, and whether GST applies to tickets or only fees (`/admin/settings`).
- [ ] **Domain** (e.g. chaldod.in), then a **Resend** account with that domain verified (SPF/DKIM DNS records)
      and the sender address for ticket emails.
