import { expect, test } from "@playwright/test";

test("docs scrolly recipe keeps two stories isolated", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.goto("/kamod-charts/recipes/scrollytelling");
  const first = page.locator("[data-scrolly-story='recipe-a']");
  const second = page.locator("[data-scrolly-story='recipe-b']");
  await expect(first.locator("[data-scrolly-values]")).toContainText("2025 Lücke");
  await expect(first.locator("[data-scrolly-table] caption")).toContainText("Gesamtentwicklung");
  await expect(first.locator("[data-scrolly-table]")).toContainText("Lücke");
  await first.locator("[data-scrolly-canton='TI']").click();
  await first.locator("[data-scrolly-next]").click();
  await expect(first).toHaveAttribute("data-scrolly-user-canton", "TI");
  await expect(first.locator("[data-scrolly-values]")).toContainText("2025 5");
  await expect(second).toHaveAttribute("data-scrolly-user-canton", "");
  await expect(second).toHaveAttribute("data-scrolly-step-active", "overall");
});
