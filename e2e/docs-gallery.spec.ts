import { expect, test, type Page } from "@playwright/test";

const basePath = "/kamod-charts/";
const restoredIds = [
  "bar-sized-vertical",
  "bar-horizontal-labels",
  "bar-grouped-legend",
  "bar-stacked",
  "bar-signed-fill",
  "bar-value-labels",
  "bar-stacked-compact",
  "bar-carrier-mtd",
  "histogram-latency",
  "scrollytelling",
  "monitoring-demo",
  "composed-recruiting",
] as const;

async function openGallery(page: Page) {
  const response = await page.goto(basePath);
  expect(response?.ok()).toBeTruthy();
  await expect(page.getByRole("heading", { name: "Every chart. Every state." })).toBeVisible();
}

test.describe("docs gallery", () => {
  test("restores every catalog card under the published base path", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => {
      consoleErrors.push(error.message);
    });

    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const cards = page.locator("[data-gallery-id]");
    await expect(cards).toHaveCount(44);
    await expect(page.getByText("Showing 44 examples")).toBeVisible();
    await expect(page.getByText("44 total")).toBeVisible();
    await expect(page.getByText("Preview unavailable.")).toHaveCount(0);

    for (const id of restoredIds) {
      const card = page.locator(`[data-gallery-id="${id}"]`);
      await expect(card.locator("svg").first()).toBeVisible();
    }

    await expect(page.locator("[data-kamod-monitoring-gallery] svg")).toHaveCount(3);
    expect(consoleErrors).toEqual([]);
  });

  test("filters, search, empty state, and reset follow the catalog", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    await page.getByRole("button", { name: "Bar", exact: true }).click();
    const barCards = page.locator('[data-gallery-kind="bar"]');
    const barCount = await barCards.count();
    expect(barCount).toBeGreaterThan(0);
    await expect(page.locator("[data-gallery-id]")).toHaveCount(barCount);
    await expect(page.getByText(`Showing ${barCount} examples`)).toBeVisible();

    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.locator("[data-gallery-id]")).toHaveCount(44);

    await page.getByLabel("Filter examples").fill("zzzz-no-such-chart");
    await expect(page.locator("[data-gallery-empty]")).toBeVisible();
    await expect(page.locator("[data-gallery-id]")).toHaveCount(0);
    await expect(page.getByText("Showing 0 examples")).toBeVisible();

    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.locator("[data-gallery-id]")).toHaveCount(44);
    await expect(page.getByLabel("Filter examples")).toHaveValue("");
  });

  test("direct gallery anchors and example links resolve", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${basePath}#bar-sized-vertical`);
    const card = page.locator("#bar-sized-vertical");
    await expect(card).toBeVisible();
    await expect(card.locator("svg").first()).toBeVisible();

    await card.getByRole("link", { name: "View example" }).click();
    await expect(page).toHaveURL(/\/kamod-charts\/charts\/bar#sized-vertical$/);
    await expect(page.locator("#sized-vertical")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sized vertical bars" })).toBeVisible();
  });

  test("light and dark themes keep charts visible", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const html = page.locator("html");
    await page.getByRole("button", { name: "Dark mode" }).click();
    await expect(html).toHaveClass(/dark/);
    await expect(page.locator("[data-gallery-id='line-basic'] svg").first()).toBeVisible();

    await page.getByRole("button", { name: "Light mode" }).click();
    await expect(html).not.toHaveClass(/dark/);
    await expect(page.locator("[data-gallery-id='line-basic'] svg").first()).toBeVisible();
  });

  test("gallery stays usable at 360px", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openGallery(page);
    await expect(page.locator("[data-gallery-id]").first()).toBeVisible();
    await page.getByRole("button", { name: "Donut", exact: true }).click();
    await expect(page.locator('[data-gallery-kind="donut"]').first()).toBeVisible();
    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
    );
    expect(fits).toBe(true);
  });
});
