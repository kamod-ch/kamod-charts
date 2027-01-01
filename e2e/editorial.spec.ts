import { expect, test } from "@playwright/test";

test("editorial figure keeps sources, keyboard, export, and canton filter", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto("/?page=editorial");
  await expect(page.getByRole("heading", { name: "Ladepunkte nach Jahr" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Zweite unabhängige Grafik" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Fixture" }).first()).toBeVisible();
  await expect(page.getByText("Data as of: 2026-12-31").first()).toBeVisible();
  await page.locator("[data-kamod-chart-surface]").first().focus();
  await page.keyboard.press("ArrowRight");
  await page.getByTestId("export-csv").click();
  await expect(page.getByTestId("csv-output")).toContainText("BE");
  await page.getByTestId("canton-zh").click();
  await page.getByTestId("export-csv").click();
  await expect(page.getByTestId("csv-output")).toContainText("ZH");
  await expect(page.getByTestId("csv-output")).not.toContainText("BE");
  await page.getByTestId("canton-reset").click();
  await page.getByTestId("export-csv").click();
  await expect(page.getByTestId("csv-output")).toContainText("TI");
  await page.getByRole("button", { name: "Download SVG" }).first().click();
});

test("editorial layout stays readable at 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto("/?page=editorial");
  await expect(page.getByRole("link", { name: "Fixture" }).first()).toBeVisible();
  await expect(page.locator("[data-kamod-chart-end-label-list]")).toBeVisible();
  await expect(page.getByText("2025 fehlt eine Meldung").first()).toBeVisible();
});
