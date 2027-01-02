import { expect, test } from "@playwright/test";

test("dual y axes share the row and keep the count axis", async ({ page }) => {
  await page.goto("/?page=composed-axes");
  const chart = page.getByTestId("composed-axes");
  const surface = chart.locator("[data-kamod-chart-surface]");
  const bar = chart.locator("[data-kamod-chart-bar]").first();
  const box = await bar.boundingBox();
  if (!box) {
    throw new Error("expected a bar");
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const tooltip = chart.locator("[data-kamod-chart-tooltip]");
  await expect(tooltip).toContainText("4,5");
  await expect(tooltip).toContainText("CHF");
  await expect(
    chart.locator("[data-kamod-chart-table-row][data-kamod-chart-active='true']"),
  ).toContainText("4,5");

  const leftTicks = chart.locator(
    '[data-kamod-chart-y-axis-orientation="left"] [data-kamod-chart-tick]',
  );
  const before = await leftTicks.allTextContents();
  await chart.getByRole("button", { name: "Rate" }).click();
  await expect(leftTicks).toHaveText(before);
  await expect(chart.locator("[data-kamod-chart-series-id='rate']")).toHaveCount(0);

  await page.getByTestId("narrow").click();
  await expect(surface).toHaveAttribute("width", "160");
  await expect(chart.locator("[data-kamod-chart-y-axis] title").first()).toContainText("CHF");
});
