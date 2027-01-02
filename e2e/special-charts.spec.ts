import { expect, test } from "@playwright/test";

test("funnel shares, gauge midpoint, and log ticks render", async ({ page }) => {
  await page.goto("/?page=special");
  const funnel = page.getByTestId("special-charts");
  await expect(funnel.locator("[data-kamod-chart-funnel-stage]").nth(2)).toHaveAttribute(
    "data-start-share",
    "0.05",
  );
  await expect(funnel.locator("[data-kamod-chart-funnel-stage]").nth(2)).toHaveAttribute(
    "data-previous-share",
    "0.25",
  );
  await expect(funnel.locator("[role='meter']")).toHaveAttribute("aria-valuenow", "75");
  await expect(
    page.getByTestId("log-chart").locator("[data-kamod-chart-tick-value='1000']"),
  ).toBeVisible();
});
