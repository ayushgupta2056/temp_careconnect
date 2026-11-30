import { expect, test } from "@playwright/test";
import { formatINR, quoteTotal, scanLogin, signQr } from "./helpers";

/**
 * THE key journey, mobile-first: home → event → book 2 runners → review (server-priced) →
 * mock Razorpay → ticket with QR → volunteer scanner: partial + full group check-in.
 */
test("book two runners, pay, get a ticket, and check the group in at the start line", async ({ page }, testInfo) => {
  const stamp = `${testInfo.project.name.startsWith("mobile") ? "M" : "D"}${Date.now().toString(36).slice(-4)}`;
  const lead = `Asha E2E ${stamp}`;
  const second = `Ravi E2E ${stamp}`;

  /* ── home → first event with a "Book now" link ── */
  await page.goto("/");
  const hrefs = await page.locator('a[href^="/events/"]').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")!.replace(/\/book$/, "")))]);
  expect(hrefs.length, "home page links to events").toBeGreaterThan(0);
  let found = false;
  for (const href of hrefs) {
    await page.goto(href);
    const book = page.getByRole("link", { name: /book now/i }).filter({ visible: true });
    if (await book.count()) {
      await book.first().click();
      found = true;
      break;
    }
  }
  expect(found, "an upcoming event is bookable").toBe(true);
  await page.waitForURL(/\/events\/[a-z0-9-]+\/book$/);

  /* ── step 1: quantity ── */
  await page.getByRole("button", { name: "Add a runner" }).click();
  await expect(page.locator("output")).toHaveText("2");
  await page.getByRole("button", { name: /next: runner details/i }).click();

  /* ── step 2: runner details ── */
  await page.locator("#a0-full_name").fill(lead);
  await page.locator("#a0-age").fill("29");
  await page.locator("#a0-instagram").fill("@asha.runs");
  await expect(page.locator("#a0-instagram"), "leading @ is stripped while typing").toHaveValue("asha.runs");
  const cat0 = page.locator('input[name="a0-run_category"]');
  // Radio chips: the input is visually hidden, so tap the chip (label). Pick the last category so multi-distance events use a non-default one.
  await page.locator("label").filter({ has: cat0.last() }).click();
  const chosenCategory = await cat0.last().getAttribute("value");
  await expect(cat0.last()).toBeChecked();
  await page.locator("#lead-email").fill("asha.e2e@example.com");
  await page.locator("#lead-phone").fill("98765 43210");

  await page.getByRole("button", { name: /copy from runner 1/i }).click();
  await expect(page.locator(`input[name="a1-run_category"][value="${chosenCategory}"]`)).toBeChecked();
  await page.locator("#a1-full_name").fill(second);
  await page.locator("#a1-age").fill("31");

  /* ── step 3: review — UI total must equal an independent server quote ── */
  const quoteReq = page.waitForRequest((r) => r.url().endsWith("/api/quote") && r.method() === "POST");
  await page.getByRole("button", { name: /review booking/i }).click();
  const sent = (await quoteReq).postDataJSON() as { eventId: string; counts: Record<string, number> };
  expect(sent.counts).toEqual({ [chosenCategory!]: 2 });
  const eventId = sent.eventId;
  await expect(page.getByRole("heading", { name: /review & pay/i })).toBeVisible();
  const serverTotal = await quoteTotal(page.request, eventId, sent.counts);
  await expect(page.getByTestId("total")).toHaveText(formatINR(serverTotal));
  await expect(page.getByText("@asha.runs", { exact: true })).toBeVisible();
  await expect(page.getByText("@@asha.runs")).toHaveCount(0);

  await page.locator("#agree").check();
  await page.getByTestId("pay").click();

  /* ── mock gateway ── */
  await page.waitForURL(/\/pay\/mock\/order_mock[A-Za-z0-9]+/);
  await expect(page.getByTestId("mock-pay")).toContainText(formatINR(serverTotal));
  await page.getByTestId("mock-pay").click();

  /* ── ticket ── */
  await page.waitForURL(/\/booking\/CHD-[A-Z0-9]{6}\?t=[^&]+&new=1/, { timeout: 60_000 });
  const url = new URL(page.url());
  const code = url.pathname.split("/").pop()!;
  const t = url.searchParams.get("t")!;
  await expect(page.getByRole("heading", { level: 1, name: /you.re in/i })).toBeVisible();
  await expect(page.getByText(`Booking confirmed · ${code}`)).toBeVisible();
  const qrImg = page.getByRole("img", { name: new RegExp(`QR code for booking ${code}`) });
  await expect(qrImg).toBeVisible();
  expect(await qrImg.getAttribute("src")).toMatch(/^data:image\/png;base64,/);
  await expect(page.getByText(lead).first()).toBeVisible();
  await expect(page.getByText(second)).toBeVisible();

  const png = await page.request.get(`/api/tickets/${code}/qr.png?t=${encodeURIComponent(t)}`);
  expect(png.status()).toBe(200);
  expect(png.headers()["content-type"]).toBe("image/png");
  expect((await png.body()).subarray(1, 4).toString()).toBe("PNG");
  // Without the access token the QR is not served.
  expect((await page.request.get(`/api/tickets/${code}/qr.png`)).status()).toBe(404);

  /* ── volunteer scanner: admin email/password → manual search fallback ── */
  await scanLogin(page);
  const eventSelect = page.getByLabel("Scanning for");
  if (await eventSelect.count()) await eventSelect.selectOption(eventId);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByLabel("Runner name or booking ID").fill(code);
  await page.getByRole("button", { name: new RegExp(code) }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Valid" })).toBeVisible();
  await expect(dialog).toContainText("2 people");
  // Only the lead has arrived: untick runner 2, check in 1 of 2.
  await dialog.getByRole("checkbox", { name: new RegExp(second) }).uncheck();
  await dialog.getByRole("button", { name: "Check in 1" }).click();
  await expect(dialog.getByRole("heading", { name: "Checked in" })).toBeVisible();
  await expect(dialog).toContainText("1 of 2 in");
  await dialog.getByRole("button", { name: /scan next/i }).first().click();
  await expect(dialog).toHaveCount(0);

  /* ── same checks against the API with a QR token signed in the test ── */
  const token = signQr(code);
  const verify = async (tok: string) => {
    const r = await page.request.post("/api/scan/verify", { data: { token: tok, eventId } });
    expect(r.status()).toBe(200);
    return r.json();
  };
  let v = await verify(token);
  expect(v.result).toBe("valid");
  expect(v.booking.code).toBe(code);
  expect(v.attendees).toHaveLength(2);
  const inA = v.attendees.filter((a: { checkedInAt: string | null }) => a.checkedInAt);
  expect(inA.map((a: { fullName: string }) => a.fullName)).toEqual([lead]);

  const remaining = v.attendees.find((a: { checkedInAt: string | null }) => !a.checkedInAt);
  const ci = await page.request.post("/api/scan/checkin", { data: { bookingId: v.booking.id, eventId, attendeeIds: [remaining.id] } });
  expect(ci.status()).toBe(200);
  expect((await ci.json()).checkedIn).toBe(1);

  v = await verify(token);
  expect(v.result).toBe("already");
  expect(v.attendees.every((a: { checkedInAt: string | null }) => a.checkedInAt)).toBe(true);

  // Checking in again is a no-op (no double count).
  const again = await page.request.post("/api/scan/checkin", { data: { bookingId: v.booking.id, eventId, attendeeIds: [remaining.id] } });
  expect((await again.json()).checkedIn).toBe(0);

  /* ── forged / junk QR codes: invalid, and never leak who's on the booking ── */
  for (const [bad, reason] of [
    ["hello there, definitely a ticket", "format"],
    [`${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}`, "signature"],
    [signQr(code, "some-other-secret-1234567890"), "signature"],
  ] as const) {
    const r = await page.request.post("/api/scan/verify", { data: { token: bad, eventId } });
    const raw = await r.text();
    const body = JSON.parse(raw);
    expect(body.result).toBe("invalid");
    expect(body.reasonCode).toBe(reason);
    expect(body.attendees).toEqual([]);
    expect(body.booking).toBeUndefined();
    expect(raw).not.toContain(lead);
    expect(raw).not.toContain(second);
  }

  /* ── the ticket page reflects the check-ins ── */
  await page.goto(`/booking/${code}?t=${encodeURIComponent(t)}`);
  await expect(page.getByText("2/2 checked in")).toBeVisible();
});
