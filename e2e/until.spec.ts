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
    await page.getByLabel("Event name").fill("Christmas drinks");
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

test.describe("bespoke pickers, sharing, error handling and visual stability", () => {
  test("creates a countdown using bespoke date, time and zone pickers, copies URL, and edits cleanly", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openAt(page, Date.UTC(2026, 11, 17, 13, 0, 0));

    await page.getByLabel("Event name").fill("Album launch!");
    await page.getByText("Weeks / Days / Hours / Minutes / Seconds").click();

    // Use bespoke Date picker popover
    await page.locator("#target-date").click();
    await expect(page.getByRole("dialog", { name: "Choose date" })).toBeVisible();
    await page.locator("#target-date-direct").fill("2027-07-17");
    await page.keyboard.press("Escape");
    await expect(page.locator("#target-date")).toHaveAttribute("data-date", "2027-07-17");

    // Use bespoke Mechanical Time picker popover
    await page.locator("#target-time").click();
    const timeDialog = page.getByRole("dialog", { name: "Choose time" });
    await expect(timeDialog).toBeVisible();
    await timeDialog.getByRole("button", { name: "18:00" }).click();
    await expect(page.locator("#target-time")).toHaveAttribute("data-time", "18:00");

    // Use bespoke Time Zone picker popover (browsable before typing + rejects abbreviations)
    await page.locator("#target-zone").click();
    const zoneDialog = page.getByRole("dialog", { name: "Choose time zone" });
    await expect(zoneDialog).toBeVisible();
    await expect(zoneDialog.locator(".gw-zone-local-badge")).toHaveText("Local");

    const zoneSearch = zoneDialog.getByRole("combobox", { name: "Search time zone" });
    await zoneSearch.fill("IST");
    await expect(zoneDialog.locator(".gw-zone-empty")).toContainText("ambiguous");

    await zoneSearch.fill("London");
    await zoneSearch.press("Enter");
    await expect(page.getByTestId("zone-meta")).toContainText("Europe/London");

    // Open countdown poster (18:00 BST in July == 17:00 UTC)
    await page.getByRole("button", { name: "Open countdown" }).click();
    await expect(page.getByTestId("poster")).toBeVisible();
    await expect(page).toHaveURL(/#t=2027-07-17T17:00Z&z=Europe\/London&n=Album\+launch%21&u=wdhms$/);

    // Copy link from poster
    await page.getByRole("button", { name: "Copy link" }).click();
    await expect(page.getByTestId("toast")).toHaveText("Link copied");
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toMatch(/\/until\/#t=2027-07-17T17:00Z&z=Europe\/London&n=Album\+launch%21&u=wdhms$/);

    // Edit pre-fills existing fields cleanly
    await page.getByRole("button", { name: "Edit" }).click();
    await expect(page.getByLabel("Event name")).toHaveValue("Album launch!");
    await expect(page.locator("#target-date")).toHaveAttribute("data-date", "2027-07-17");
    await expect(page.locator("#target-time")).toHaveAttribute("data-time", "18:00");

    // Switch to Just Days hides time and zone pickers
    await page.getByText("Just Days").click();
    await expect(page.locator("#target-time")).toBeHidden();
    await expect(page.locator("#target-zone")).toBeHidden();
    await page.getByRole("button", { name: "Update countdown" }).click();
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

  test("split-flap seconds bay holds rock-steady width as digits flip", async ({ page }) => {
    const hash = "#t=2026-12-25T09:00:00Z&z=UTC&u=dhms";
    await openAt(page, Date.UTC(2026, 11, 25, 8, 59, 48), hash);

    const secBay = page.getByTestId("digits-seconds");
    const widths: number[] = [];
    for (let i = 0; i < 4; i++) {
      const box = await secBay.boundingBox();
      expect(box).not.toBeNull();
      widths.push(Math.round(box!.width));
      await page.clock.runFor(1000);
    }
    expect(new Set(widths).size).toBe(1);
  });

  test("fits cleanly at 375px phone width and 760px tablet with zero horizontal overflow, including long horizons and popovers", async ({
    page,
  }) => {
    for (const [width, height] of [
      [375, 812],
      [760, 800],
    ] as const) {
      await page.setViewportSize({ width, height });
      for (const hash of [
        "",
        "#t=2027-07-17T08:00Z&z=Europe/London&n=Summer+holiday&u=wdhms",
        "#t=2028-06-01T18:00Z&z=Europe/London&n=Far+ahead&u=dhms",
        "#t=2035-12-31&n=Ten+years&u=d",
      ]) {
        await openAt(page, Date.UTC(2026, 11, 17, 13, 0, 0), hash);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
        expect(overflow).toBe(false);
      }
    }

    // Mobile 375x812 Time picker bottom sheet must remain completely inside the viewport
    await page.setViewportSize({ width: 375, height: 812 });
    await openAt(page, Date.UTC(2026, 11, 17, 13, 0, 0));
    await page.locator("#target-time").click();
    const timeRect = await page.getByRole("dialog", { name: "Choose time" }).boundingBox();
    expect(timeRect).not.toBeNull();
    expect(timeRect!.x).toBeGreaterThanOrEqual(0);
    expect(timeRect!.x + timeRect!.width).toBeLessThanOrEqual(375);
    expect(timeRect!.y + timeRect!.height).toBeLessThanOrEqual(812);
  });

  test("desktop 1280x800 popovers flip upward cleanly, support keyboard nav, and restore focus on Escape", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openAt(page, Date.UTC(2026, 11, 17, 13, 0, 0));

    // Date popover stays in viewport, supports ArrowRight, and restores focus on Escape
    await page.locator("#target-date").click();
    const dateDialog = page.getByRole("dialog", { name: "Choose date" });
    await expect(dateDialog).toBeVisible();
    const dateRect = await dateDialog.boundingBox();
    expect(dateRect!.y).toBeGreaterThanOrEqual(0);
    expect(dateRect!.y + dateRect!.height).toBeLessThanOrEqual(800);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Escape");
    await expect(page.locator("#target-date")).toBeFocused();

    // Time popover stays in viewport and supports direct HH:MM typing
    await page.locator("#target-time").click();
    const timeDialog = page.getByRole("dialog", { name: "Choose time" });
    await expect(timeDialog).toBeVisible();
    const timeRect = await timeDialog.boundingBox();
    expect(timeRect!.y).toBeGreaterThanOrEqual(0);
    expect(timeRect!.y + timeRect!.height).toBeLessThanOrEqual(800);
    await page.keyboard.type("19:37");
    await page.keyboard.press("Enter");
    await expect(page.locator("#target-time")).toHaveAttribute("data-time", "19:37");
    await expect(page.locator("#target-time")).toBeFocused();

    // Zone popover stays in viewport and restores focus on Escape
    await page.locator("#target-zone").click();
    const zoneDialog = page.getByRole("dialog", { name: "Choose time zone" });
    await expect(zoneDialog).toBeVisible();
    const zoneRect = await zoneDialog.boundingBox();
    expect(zoneRect!.y).toBeGreaterThanOrEqual(0);
    expect(zoneRect!.y + zoneRect!.height).toBeLessThanOrEqual(800);
    await page.keyboard.press("Escape");
    await expect(page.locator("#target-zone")).toBeFocused();
  });
});
