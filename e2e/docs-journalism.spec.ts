import { expect, test } from "@playwright/test";

test("docs journalism pilot filters by canton and keeps two articles isolated", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.goto("/kamod-charts/examples/charging-infrastructure");
  await expect(page.getByText("Fiktive Testdaten · drei Kantone").first()).toBeVisible();
  const first = page.locator("[data-charging-article='pilot-a']");
  const second = page.locator("[data-charging-article='pilot-b']");
  await expect(first.locator("[data-visual-table-key='ZH']")).toContainText("90");
  await first.locator("[data-canton='BE']").click();
  await expect(first.locator("[data-kamod-editorial-filter]")).toContainText("Bern");
  await expect(second.locator("[data-kamod-editorial-filter]")).toContainText("Alle Kantone");
  await first.locator("[data-canton='all']").click();
  await expect(first.locator("[data-completeness-note]")).toContainText("2 von 3");
});
