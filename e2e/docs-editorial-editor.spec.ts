import { expect, test } from "@playwright/test";

test("docs editorial editor previews the imported journalism snapshot", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.goto("/kamod-charts/examples/editorial-editor");
  const root = page.locator("[data-editorial-editor='docs-editor']");
  await expect(root.locator("[data-fictional-note]")).toBeVisible();
  await root.locator("[data-editor-confirm-mapping]").click();
  await root.locator("[data-editor-snapshot]").click();
  await expect(root.locator("[data-editor-timeseries]")).toContainText("2025 fehlt eine Meldung");
  await root.locator("[data-editor-preview-width='390']").click();
  await expect(root.locator("[data-editor-preview]")).toHaveAttribute("data-preview-width", "390");
  await root.locator("[data-editor-review]").click();
  await expect(root.locator("[data-editor-review-status]")).toHaveText("Prüfung gültig.");
});
