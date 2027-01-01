import { expect, test } from "@playwright/test";

test("docs csv import previews completeness from the journalism fixture", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.goto("/kamod-charts/examples/csv-import");
  const root = page.locator("[data-csv-import='docs-import']");
  await expect(root.locator("[data-fictional-note]")).toBeVisible();
  await root.locator("[data-csv-confirm-mapping]").click();
  await expect(root.locator("[data-csv-quality]")).toContainText("2025 Lücke");
  await root.locator("[data-csv-snapshot]").click();
  await expect(root.locator("[data-csv-released-columns]")).toContainText("year, canton, points");
});
