import { expect, test } from "@playwright/test";

test("keyboard inspection, legend hiding, table, and leaving the chart", async ({ page }) => {
  await page.goto("/?page=a11y");
  const surface = page.locator("#a11y-line");
  await surface.click();
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("a11y-active")).toHaveText("1");
  await expect(page.locator("#a11y-line")).toContainText("Revenue and cost for three months.");
  await expect(page.getByTestId("a11y-table")).toContainText("Feb");
  await expect(page.getByTestId("a11y-table")).toContainText("30");
  await page.locator("[data-kamod-chart-legend-item]", { hasText: "Revenue" }).click();
  await expect(page.locator("[data-kamod-chart-series-id='revenue']")).toHaveCount(0);
  await expect(page.locator("[data-kamod-chart-series-id='cost']")).toBeVisible();
  await page.locator("[data-kamod-chart-legend-item]", { hasText: "Cost" }).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Next section" })).toBeFocused();
});

test("static dashboard svg is visible without javascript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/ssr-dashboard.html");
  await expect(page.getByText("Text alternative for the revenue and cost charts.")).toBeVisible();
  await expect(page.locator("#ssr-line")).toBeVisible();
  await expect(page.locator("#ssr-area")).toBeVisible();
  await context.close();
});
