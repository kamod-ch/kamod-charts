import { expect, test } from "@playwright/test";

test("extended charts expose hierarchy, sums, candles, flow, and leap day", async ({ page }) => {
  await page.goto("/?page=extended");
  const root = page.getByTestId("extended-charts");
  await expect(root.locator("[data-kamod-treemap-tile][data-id='logs']")).toHaveAttribute(
    "data-value",
    "6",
  );
  await expect(root.locator("[data-id='mid']")).toHaveAttribute("data-running", "80");
  await expect(root.locator("[data-id='end']")).toHaveAttribute("data-running", "100");
  await expect(root.locator("[data-kamod-candlestick-candle]")).toHaveCount(2);
  await expect(root.locator("[data-id='D']")).toHaveAttribute("data-inflow", "10");
  const sweep = Number(
    await root.locator("[data-kamod-sunburst-arc][data-id='small']").getAttribute("data-sweep"),
  );
  expect(sweep).toBeCloseTo(90, 0);
  await expect(root.locator("[data-outliers]")).toHaveAttribute("data-outliers", "100");
  await expect(root.locator("[data-key='2024-02-29']")).toHaveAttribute("data-value", "4");
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(root.locator("[data-key='2024-02-29']")).toBeVisible();
});
