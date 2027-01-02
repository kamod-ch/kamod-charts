import { expect, test } from "@playwright/test";

test("explicit cross-filter interaction, keyboard, independent host controls and reset", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 900 });
  await page.goto("/?page=cross-filter");
  const cities = page.locator('[data-kamod-dashboard-panel="cities"]');
  const products = page.locator('[data-kamod-dashboard-panel="products"]');
  const trend = page.locator('[data-kamod-dashboard-panel="trend"]');
  const bar = cities.locator("[data-kamod-chart-bar]").first();
  await expect(bar).toBeVisible();
  await expect(trend).toHaveAttribute("data-kamod-dashboard-row-count", "12");
  await bar.hover();
  await expect(trend).toHaveAttribute("data-kamod-dashboard-row-count", "12");
  await expect(page.getByRole("status").filter({ hasText: "No active filters" })).toBeVisible();
  await bar.click();
  await expect(page.locator('[data-kamod-dashboard-filter="city"]')).toContainText("Zurich");
  // A city occurs on every day; a city/product intersection occurs on four days.
  const productSvg = products.locator("[data-kamod-chart-surface]");
  await productSvg.focus();
  await page.keyboard.press("Home");
  await expect(trend).toHaveAttribute("data-kamod-dashboard-row-count", "12");
  await page.keyboard.press("Enter");
  await expect(trend).toHaveAttribute("data-kamod-dashboard-row-count", "4");
  await page.getByRole("button", { name: "Toggle orders 250–500" }).click();
  await expect(page.locator('[data-kamod-dashboard-filter="amount"]')).toBeVisible();
  await page.getByRole("button", { name: "Clear all filters" }).click();
  await expect(trend).toHaveAttribute("data-kamod-dashboard-row-count", "12");
  await expect(page.locator("[data-kamod-dashboard-filter]")).toHaveCount(0);
});
