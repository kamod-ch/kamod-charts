import { expect, test } from "@playwright/test";

test("a wide line keeps the raw count and the spike", async ({ page }) => {
  await page.goto("/?page=large-series");
  const chart = page.getByTestId("large-series");
  const surface = chart.locator("[data-kamod-chart-surface]");
  await expect(surface).toHaveAttribute("data-kamod-chart-raw-count", "4000");
  await expect(surface).toHaveAttribute("data-kamod-chart-geometry-mode", "reduced");
  const geometry = Number(await surface.getAttribute("data-kamod-chart-geometry-count"));
  expect(geometry).toBeGreaterThan(0);
  expect(geometry).toBeLessThan(4000);
  await expect(chart.locator("[data-kamod-chart-line-series]")).toHaveAttribute(
    "data-kamod-chart-geometry-max",
    "50",
  );
});
