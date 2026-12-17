import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

const LON = "Europe/London";
const CHI = "America/Chicago";
const SYD = "Australia/Sydney";

// Block GoatCounter tracking pixel so automated runs never record page views.
test.beforeEach(async ({ context }) => {
  await context.route("https://gloriousworks.goatcounter.com/**", (route) => route.abort());
});

async function openAt(page: Page, atMs: number, hash = "") {
  await page.clock.install({ time: new Date(atMs) });
  await page.goto(`./${hash}`);
}

test.describe("static export and zero-storage invariants", () => {
  test("exported HTML contains no build-time dates, no inline scripts, and no inline styles", () => {
    const html = readFileSync(join(import.meta.dirname, "..", "out", "index.html"), "utf8");
    expect(html).not.toMatch(/202\d-\d{2}-\d{2}/);
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/i);
    expect(html).not.toMatch(/<style[\s>]/i);
    expect(html).not.toMatch(/\sstyle=/i);
    expect(html).toContain("gloriousworks.goatcounter.com/count?p=%2Funtil%2F");
  });

  test("sets zero cookies and touches neither localStorage nor sessionStorage", async ({ page }) => {
    await openAt(page, Date.UTC(2026, 11, 17, 13, 0, 0));
    await page.getByLabel("Event name").fill("Winter walk");
    await page.getByRole("button", { name: "Open countdown" }).click();
    await expect(page.getByTestId("poster")).toBeVisible();
    await page.getByRole("button", { name: "Edit" }).click();
    await expect(page.getByRole("heading", { name: "Until." })).toBeVisible();

    const storage = await page.evaluate(() => ({
      cookie: document.cookie,
      local: window.localStorage.length,
      session: window.sessionStorage.length,
    }));
    expect(storage).toEqual({ cookie: "", local: 0, session: 0 });
  });
});

test.describe("cross-zone countdown accuracy", () => {
  test("fixed instant agrees to the second across London, Chicago and Sydney", async ({ page }, info) => {
    const hash = "#t=2026-12-25T09:00Z&z=Europe/London&n=Christmas+morning&u=dhms";
    await openAt(page, Date.UTC(2026, 11, 24, 8, 59, 59), hash);

    await expect(page.getByTestId("event-name")).toHaveText("Christmas morning");
    await expect(page.getByTestId("value-days")).toHaveText("1");
    await expect(page.getByTestId("label-days")).toHaveText("Day");
    await expect(page.getByTestId("value-hours")).toHaveText("00");
    await expect(page.getByTestId("value-minutes")).toHaveText("00");
    await expect(page.getByTestId("value-seconds")).toHaveText("01");
    await expect(page.getByTestId("label-seconds")).toHaveText("Second");

    if (info.project.name === LON) {
      await expect(page.getByTestId("target-primary")).toHaveText("Friday 25 December 2026, 09:00 GMT");
      await expect(page.getByTestId("target-secondary")).toBeHidden();
    } else if (info.project.name === CHI) {
      await expect(page.getByTestId("target-primary")).toContainText("03:00");
      await expect(page.getByTestId("target-primary")).toContainText("(your time)");
      await expect(page.getByTestId("target-secondary")).toHaveText("09:00 GMT in London");
    } else if (info.project.name === SYD) {
      await expect(page.getByTestId("target-primary")).toContainText("20:00");
      await expect(page.getByTestId("target-primary")).toContainText("(your time)");
      await expect(page.getByTestId("target-secondary")).toHaveText("09:00 GMT in London");
    }
  });

  test("ticks smoothly to zero, stops permanently, and never counts up", async ({ page }) => {
    const hash = "#t=2026-12-25T09:00Z&z=Europe/London&n=Door+opens&u=dhms";
    await openAt(page, Date.UTC(2026, 11, 25, 8, 59, 58), hash);

    await expect(page.getByTestId("value-seconds")).toHaveText("02");
    await page.clock.runFor(1000);
    await expect(page.getByTestId("value-seconds")).toHaveText("01");

    await page.clock.runFor(1000);
    await expect(page.getByTestId("value-seconds")).toHaveText("00");
    await expect(page.getByTestId("arrival-stamp")).toHaveText("Time's up");
    await expect(page.getByTestId("poster")).toHaveAttribute("data-status", "concluded");

    // Advance 10 minutes past zero: still stopped cleanly at zero.
    await page.clock.runFor(10 * 60_000);
    await expect(page.getByTestId("value-days")).toHaveText("0");
    await expect(page.getByTestId("value-hours")).toHaveText("00");
    await expect(page.getByTestId("value-minutes")).toHaveText("00");
    await expect(page.getByTestId("value-seconds")).toHaveText("00");
    await expect(page.getByTestId("arrival-stamp")).toHaveText("Time's up");
  });

  test("wdhms displays 5 cells and rolls weeks cleanly", async ({ page }) => {
    const hash = "#t=2027-01-10T12:00Z&z=UTC&u=wdhms";
    await openAt(page, Date.UTC(2027, 0, 3, 12, 0, 0), hash);

    await expect(page.getByTestId("value-weeks")).toHaveText("1");
    await expect(page.getByTestId("label-weeks")).toHaveText("Week");
    await expect(page.getByTestId("value-days")).toHaveText("0");
    await expect(page.getByTestId("value-hours")).toHaveText("00");
    await expect(page.getByTestId("value-minutes")).toHaveText("00");
    await expect(page.getByTestId("value-seconds")).toHaveText("00");

    await page.clock.runFor(1000);
    await expect(page.getByTestId("value-weeks")).toHaveText("0");
    await expect(page.getByTestId("value-days")).toHaveText("6");
    await expect(page.getByTestId("value-hours")).toHaveText("23");
    await expect(page.getByTestId("value-minutes")).toHaveText("59");
    await expect(page.getByTestId("value-seconds")).toHaveText("59");
  });

  test("Just Days honours local midnight in each viewer zone", async ({ page }, info) => {
    // 2026-12-24T22:00Z is 24 Dec in London and Chicago, already 25 Dec in Sydney.
    await openAt(page, Date.UTC(2026, 11, 24, 22, 0, 0), "#t=2026-12-25&n=Christmas&u=d");

    await expect(page.getByTestId("event-name")).toHaveText("Christmas");
    await expect(page.getByTestId("target-primary")).toHaveText("Friday 25 December 2026");

    if (info.project.name === SYD) {
      await expect(page.getByTestId("today-word")).toHaveText("Today.");
      await expect(page.getByTestId("poster")).toHaveAttribute("data-status", "today");
    } else {
      await expect(page.getByTestId("value-days")).toHaveText("1");
      await expect(page.getByTestId("label-days")).toHaveText("Day");
      await expect(page.getByTestId("poster")).toHaveAttribute("data-status", "counting");
    }
  });

  test("past Just Days rests at 0 days with Passed stamp", async ({ page }) => {
    await openAt(page, Date.UTC(2026, 11, 27, 12, 0, 0), "#t=2026-12-25&n=Christmas&u=d");
    await expect(page.getByTestId("value-days")).toHaveText("0");
    await expect(page.getByTestId("arrival-stamp")).toHaveText("Passed");
    await expect(page.getByTestId("target-primary")).toHaveText("Passed on Friday 25 December 2026");
  });
});

test.describe("builder, sharing, error handling and visual stability", () => {
  test("creates a countdown link, rejects zone abbreviations, copies URL, and edits cleanly", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openAt(page, Date.UTC(2026, 11, 17, 13, 0, 0));

    await page.getByLabel("Event name").fill("Album launch!");
    await page.getByText("Weeks / Days / Hours / Minutes / Seconds").click();
    await page.getByLabel("Date").fill("2027-07-17");
    await page.getByLabel("Time", { exact: true }).fill("09:00");

    // Verify ambiguous abbreviation is rejected cleanly
    const zoneInput = page.getByRole("combobox", { name: "Time zone" });
    await zoneInput.fill("IST");
    await expect(page.locator(".zone-empty")).toContainText("ambiguous");

    // Pick London via search
    await zoneInput.fill("London");
    await zoneInput.press("Enter");
    await expect(page.getByTestId("zone-meta")).toContainText("Europe/London");

    // Open countdown poster
    await page.getByRole("button", { name: "Open countdown" }).click();
    await expect(page.getByTestId("poster")).toBeVisible();
    await expect(page).toHaveURL(/#t=2027-07-17T08:00Z&z=Europe\/London&n=Album\+launch%21&u=wdhms$/);

    // Copy link from poster
    await page.getByRole("button", { name: "Copy link" }).click();
    await expect(page.getByTestId("toast")).toHaveText("Link copied");
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toMatch(/\/until\/#t=2027-07-17T08:00Z&z=Europe\/London&n=Album\+launch%21&u=wdhms$/);

    // Edit pre-fills existing fields
    await page.getByRole("button", { name: "Edit" }).click();
    await expect(page.getByLabel("Event name")).toHaveValue("Album launch!");
    await expect(page.getByLabel("Date")).toHaveValue("2027-07-17");
    await expect(page.getByLabel("Time", { exact: true })).toHaveValue("09:00");

    // Switch to Just Days hides time and zone
    await page.getByText("Just Days").click();
    await expect(page.getByLabel("Time", { exact: true })).toBeHidden();
    await expect(zoneInput).toBeHidden();
    await page.getByRole("button", { name: "Open countdown" }).click();
    await expect(page).toHaveURL(/#t=2027-07-17&n=Album\+launch%21&u=d$/);

    // New clears back to bare builder
    await page.getByRole("button", { name: "New" }).click();
    await expect(page).toHaveURL(/\/until\/$/);
    await expect(page.getByRole("heading", { name: "Until." })).toBeVisible();
  });

  test("falls back calmly to builder on malformed hash and renders untrusted event names as plain text", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await openAt(page, Date.UTC(2026, 11, 17, 13, 0, 0), "#t=not-a-date&u=dhms");
    await expect(page.getByTestId("notice")).toContainText("invalid target date");
    await expect(page.locator("body")).not.toContainText("NaN");

    await page.goto("./#t=2027-01-01&n=%3Cimg+src%3Dx+onerror%3Dalert(1)%3E&u=d");
    await expect(page.getByTestId("event-name")).toHaveText("<img src=x onerror=alert(1)>");
    expect(errors).toEqual([]);
  });

  test("seconds digits do not shift horizontally as numbers tick", async ({ page }) => {
    const hash = "#t=2026-12-25T09:00:00Z&z=UTC&u=dhms";
    await openAt(page, Date.UTC(2026, 11, 25, 8, 59, 48), hash);

    const secEl = page.getByTestId("value-seconds");
    const widths: number[] = [];
    for (let i = 0; i < 4; i++) {
      const box = await secEl.boundingBox();
      expect(box).not.toBeNull();
      widths.push(Math.round(box!.width));
      await page.clock.runFor(1000);
    }
    expect(new Set(widths).size).toBe(1);
  });

  test("fits cleanly at 375px phone width with zero horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });

    for (const hash of [
      "",
      "#t=2027-07-17T08:00Z&z=Europe/London&n=Summer+holiday&u=wdhms",
      "#t=2027-07-17T08:00Z&z=Europe/London&n=Summer+holiday&u=dhms",
      "#t=2027-07-17&n=Summer+holiday&u=d",
    ]) {
      await openAt(page, Date.UTC(2026, 11, 17, 13, 0, 0), hash);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      expect(overflow).toBe(false);
    }
  });
});
