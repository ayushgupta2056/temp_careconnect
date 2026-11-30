import { expect, test, type Page } from "@playwright/test";
import { eventSlugsFromHome, firstBookableEvent } from "./helpers";

/** Every public page: 200, no console errors, one h1, alt on every image, no sideways scroll on phones. */

type Target = { path: string; optional?: boolean };

async function targets(request: Parameters<typeof firstBookableEvent>[0]): Promise<Target[]> {
  const e = await firstBookableEvent(request);
  const slugs = await eventSlugsFromHome(request);
  return [
    { path: "/" },
    { path: `/events/${e.slug}` },
    { path: `/events/${e.slug}/book` },
    // a non-bookable (past) event page too, if the home page links one
    ...slugs.filter((s) => s !== e.slug).slice(0, 2).map((s) => ({ path: `/events/${s}` })),
    { path: "/my-booking" },
    { path: "/terms", optional: true },
    { path: "/privacy", optional: true },
    { path: "/refunds", optional: true },
    { path: "/contact", optional: true },
  ];
}

function watchConsole(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  return errors;
}

test("public pages render cleanly", async ({ page, request }, testInfo) => {
  const mobile = testInfo.project.name.startsWith("mobile");
  const missing: string[] = [];
  for (const t of await targets(request)) {
    await test.step(t.path, async () => {
      const errors = watchConsole(page);
      const res = await page.goto(t.path, { waitUntil: "load" });
      if (t.optional && res?.status() === 404) {
        missing.push(t.path);
        return;
      }
      expect(res?.status(), `${t.path} status`).toBe(200);
      await page.waitForLoadState("networkidle").catch(() => {});

      await expect(page.locator("h1"), `${t.path}: exactly one h1`).toHaveCount(1);
      const noAlt = await page.locator("img:not([alt])").evaluateAll((imgs) => imgs.map((i) => (i as HTMLImageElement).src.slice(0, 80)));
      expect(noAlt, `${t.path}: images without alt`).toEqual([]);
      if (mobile) {
        const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
        expect(sw, `${t.path}: horizontal scroll at ${cw}px`).toBeLessThanOrEqual(cw);
      }
      expect(errors, `${t.path}: console errors`).toEqual([]);
      page.removeAllListeners("console");
      page.removeAllListeners("pageerror");
    });
  }
  if (missing.length) testInfo.annotations.push({ type: "missing-pages", description: missing.join(", ") });
  test.info().annotations.push({ type: "note", description: missing.length ? `Not built yet (404): ${missing.join(", ")}` : "All legal pages present" });
});

test("staff areas redirect to their sign-in pages when logged out", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login(\?|$)/);
  await expect(page.locator("h1")).toHaveCount(1);

  await page.goto("/admin/events");
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Fevents/);

  await page.goto("/scan");
  await expect(page).toHaveURL(/\/scan\/login$/);
  await expect(page.getByRole("heading", { level: 1, name: /scanner/i })).toBeVisible();
});

test("scan APIs refuse anonymous callers", async ({ request }) => {
  const r = await request.post("/api/scan/verify", { data: { token: "x", eventId: "00000000-0000-4000-8000-000000000000" } });
  expect(r.status()).toBe(401);
});
