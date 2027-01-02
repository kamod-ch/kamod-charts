import { expect, test } from "@playwright/test";

test("schematic canton map joins three values, filters, resets, and exports attribution", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 1600 });
  await page.goto("/?page=canton-map");
  const root = page.getByTestId("canton-map-fixture");
  await expect(root.locator("[data-map-geometry-label]")).toHaveText("Schematische Testansicht");
  await expect(root.locator("[data-kamod-canton-map]")).toHaveAttribute("data-map-reported", "3");
  await expect(root.locator("[data-kamod-canton-map]")).toHaveAttribute("data-map-missing", "23");
  await expect(root.locator("[data-map-diagnosis]")).toContainText("Unbekannte IDs: XX");
  await expect(root.locator('[data-map-row="ZH"]')).toContainText("90");
  await expect(root.locator('[data-map-row="LU"]')).toContainText("fehlende Meldung");
  await root.locator("[data-canton-choice] [data-canton='BE']").click();
  await expect(root.locator("[data-map-filter]")).toHaveText("BE");
  await expect(root.locator("[data-kamod-canton-map]")).toHaveAttribute("data-map-selected", "BE");
  await root.locator("[data-canton='reset']").click();
  await expect(root.locator("[data-map-filter]")).toHaveText("Alle Kantone");
  await root.locator("[data-canton-choice] [data-canton='ZH']").focus();
  await page.keyboard.press("Enter");
  await expect(root.locator("[data-map-filter]")).toHaveText("ZH");
  await root.locator("[data-kamod-canton-map]").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(root.locator("[data-map-filter]")).toHaveText("BE");
  await root.locator("[data-canton='reset']").click();
  await expect(root.locator("[data-map-csv]")).toContainText("Schematische Testgeometrie");
  await expect(root.locator("[data-map-attribution-text]")).toContainText(
    "Keine amtliche Kantonsgrenze",
  );
  await root.locator("[data-map-year='2024']").click();
  await expect(root.locator('[data-map-row="TI"]')).toHaveAttribute("data-map-status", "zero");
  await root.locator("[data-map-year='2025']").click();
  await expect(root.locator('[data-map-row="BE"]')).toHaveAttribute("data-map-status", "missing");
  await root.locator("[data-map-empty-toggle]").click();
  await expect(root.locator("[data-kamod-canton-map]")).toHaveAttribute("data-map-empty", "true");
  await expect(root.locator("[data-map-diagnosis]")).toContainText("Keine Daten.");
  await root.locator("[data-map-empty-toggle]").click();
  await root.locator("[data-map-relative-toggle]").click();
  await expect(root.locator("[data-map-reference]")).toContainText("Nenner 350");
  await expect(root.locator("[data-map-national]")).toHaveAttribute(
    "data-national-method",
    "ratio",
  );
});

test("canton map stays readable at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 1400 });
  await page.goto("/?page=canton-map");
  const root = page.getByTestId("canton-map-fixture");
  await expect(root.locator("[data-kamod-canton-map-list]")).toBeVisible();
  await expect(root.locator("[data-kamod-canton-map-table]")).toBeVisible();
});
