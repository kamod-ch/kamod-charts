import { expect, test } from "@playwright/test";

test("small multiples keep the same year, columns, and panels after hover", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 1100 });
  await page.goto("/?page=small-multiples");
  const root = page.getByTestId("small-multiples-fixture");
  await expect(root.locator("[data-small-multiple]")).toHaveCount(3);
  await expect(root.locator("[data-small-multiples-legend]")).toContainText("Ladepunkte");
  await root.locator('[data-year="2025"]').click();
  await expect(root.locator("[data-small-multiples]")).toHaveAttribute(
    "data-selected-year",
    "2025",
  );
  await expect(root.locator('[data-small-multiple="ZH"]')).toHaveAttribute(
    "data-year-status",
    "value",
  );
  await expect(root.locator('[data-small-multiple="BE"]')).toHaveAttribute(
    "data-year-status",
    "missing",
  );
  await expect(root.locator('[data-small-multiple="BE"]')).toContainText("fehlende Meldung");
  await expect(root.locator('[data-small-multiple="TI"]')).toContainText("5");
  const plot = root.locator('[data-small-multiple="ZH"] svg');
  await plot.hover();
  await expect(root.locator("[data-small-multiple]")).toHaveCount(3);
  await root.locator('[data-columns-set="1"]').click();
  await expect(root.locator("[data-small-multiples]")).toHaveAttribute("data-columns", "1");
  await root.locator('[data-columns-set="2"]').click();
  await expect(root.locator("[data-small-multiples]")).toHaveAttribute("data-columns", "2");
  await root.locator('[data-columns-set="3"]').click();
  await expect(root.locator("[data-small-multiples]")).toHaveAttribute("data-columns", "3");
  await root.locator('[data-panel-set="26"]').click();
  await expect(root.locator("[data-small-multiple]")).toHaveCount(26);
  await expect(root.locator("[data-small-multiple-title]").first()).toBeVisible();
  await expect(root.locator("[data-small-multiples-table]")).toContainText("Genève");
  await root.getByRole("button", { name: "Independent" }).click();
  await expect(root.locator("[data-small-multiple]").first()).toHaveAttribute(
    "data-y-scale",
    "independent",
  );
  await expect(root.locator("[data-scale-label]").first()).toHaveText("Independent scale");
});

test("small multiples stay readable at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto("/?page=small-multiples");
  const root = page.getByTestId("small-multiples-fixture");
  await expect(root.locator("[data-small-multiples]")).toHaveAttribute("data-columns", "1");
  await expect(root.locator("[data-small-multiple-title]").first()).toHaveText("Zürich");
  await expect(root.locator("[data-small-multiples-table]")).toBeVisible();
});
