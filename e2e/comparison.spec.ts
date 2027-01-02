import { expect, test } from "@playwright/test";

test("comparison toggles dumbbell and slope, keyboard, export, and incomplete 2025", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto("/?page=comparison");
  const root = page.getByTestId("comparison-fixture");
  await expect(root.locator("[data-kamod-comparison]")).toHaveAttribute("data-variant", "dumbbell");
  await expect(root.locator("[data-comparison-key='ZH']").first()).toHaveAttribute(
    "data-delta",
    "30",
  );
  await expect(
    root.locator("[data-kamod-comparison-table] tr[data-comparison-key='TI']"),
  ).toContainText("nicht definiert");
  await root.locator("[data-variant-toggle='slope']").click();
  await expect(root.locator("[data-kamod-comparison]")).toHaveAttribute("data-variant", "slope");
  await expect(root.locator("[data-comparison-key='BE']").first()).toHaveAttribute(
    "data-delta",
    "20",
  );
  await root.locator("svg").focus();
  await page.keyboard.press("ArrowDown");
  await expect(root.locator("[data-comparison-active]")).toContainText("Bern");
  const csv = await root.locator("[data-comparison-csv]").textContent();
  expect(csv).toContain("Zürich,60,90,30,0.5,complete");
  await root.locator("[data-end-year='2025']").click();
  await expect(
    root.locator("[data-kamod-comparison-table] tr[data-comparison-key='BE']"),
  ).toHaveAttribute("data-status", "incomplete");
  await expect(root.locator("[data-kamod-comparison-table]")).toContainText("unvollständig");
});

test("comparison stays readable at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto("/?page=comparison");
  const root = page.getByTestId("comparison-fixture");
  await expect(root.locator("[data-kamod-comparison-table]")).toBeVisible();
  await expect(root.locator("[data-comparison-end-label]")).toHaveCount(0);
  await expect(root.locator("[data-comparison-key='ZH']").first()).toBeVisible();
});
