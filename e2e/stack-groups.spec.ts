import { expect, test } from "@playwright/test";

test("stacked bars keep separate positive and negative bounds", async ({ page }) => {
  await page.goto("/?page=stack");
  const chart = page.getByTestId("stack-chart");
  await expect(chart.locator("g[data-kamod-chart-series-id='c']")).toHaveAttribute(
    "data-kamod-chart-stack-end",
    "8",
  );
  await expect(chart.locator("g[data-kamod-chart-series-id='d']")).toHaveAttribute(
    "data-kamod-chart-stack-end",
    "-6",
  );

  const bar = chart.locator("g[data-kamod-chart-series-id='c']");
  const box = await bar.boundingBox();
  if (!box) {
    throw new Error("expected stacked bar");
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(chart.locator("[data-kamod-chart-tooltip]")).toContainText("3");
  await expect(chart.locator("[data-kamod-chart-tooltip]")).toContainText("8");
});
