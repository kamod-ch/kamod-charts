import { expect, test } from "@playwright/test";

test("controlled legend and selection follow the parent", async ({ page }) => {
  await page.goto("/?page=controlled");
  const revenue = page.locator("[data-kamod-chart-series-id=revenue]");
  await expect(revenue).toBeVisible();

  await page.locator("[data-kamod-chart-legend-item]", { hasText: "Revenue" }).click();
  await expect(page.getByTestId("hidden-proposals")).toHaveText("1");
  await expect(revenue).toBeVisible();

  await page.getByTestId("apply-hide").click();
  await expect(revenue).toHaveCount(0);
  await expect(page.locator("[data-kamod-chart-series-id=cost]")).toBeVisible();

  await page.getByTestId("external-index").click();
  await expect(page.getByTestId("active-index")).toHaveText("2");
  await expect(page.getByTestId("active-proposals")).toHaveText("0");
});
