import { expect, test } from "@playwright/test";

test("sync fixture renders paired time-series charts", async ({ page }) => {
  await page.goto("/?page=sync");
  await expect(page.getByRole("img", { name: /Hourly traffic/i })).toBeVisible();
  await expect(page.getByRole("img", { name: /Application clicks/i })).toBeVisible();
  await expect(page.locator("[data-kamod-chart-surface]")).toHaveCount(2);
});

test("synced charts follow an external value, a local selection, a miss, and leave", async ({
  page,
}) => {
  await page.goto("/?page=sync");
  await page.getByTestId("sync-external").click();
  await expect(page.getByTestId("sync-traffic-index")).toHaveText("2");
  await expect(page.getByTestId("sync-clicks-index")).toHaveText("1");

  await page.getByTestId("sync-user").click();
  await expect(page.getByTestId("sync-traffic-index")).toHaveText("5");
  await expect(page.getByTestId("sync-clicks-index")).toHaveText("2");
  await expect(page.getByTestId("sync-x-value")).toHaveText(String(Date.UTC(2024, 5, 1, 5)));

  await page.getByTestId("sync-miss").click();
  await expect(page.getByTestId("sync-traffic-index")).toHaveText("");
  await expect(page.getByTestId("sync-clicks-index")).toHaveText("");

  await page.getByTestId("sync-user").click();
  await page.getByTestId("sync-leave").click();
  await expect(page.getByTestId("sync-x-value")).toHaveText("");
  await expect(page.getByTestId("sync-traffic-index")).toHaveText("");
  await expect(page.getByTestId("sync-clicks-index")).toHaveText("");
});
