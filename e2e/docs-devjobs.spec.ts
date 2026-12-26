import { expect, test } from "@playwright/test";

const openDevjobs = async (page: import("@playwright/test").Page) => {
  await page.goto("/kamod-charts/examples/devjobs");
};

test("KW 50 shows calls, applications, and the de-DE rate", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openDevjobs(page);
  const row = page.locator("[data-week='kw50']");
  await expect(row).toContainText("1.800");
  await expect(row).toContainText("81");
  await expect(row).toContainText("4,5");
  await expect(page.locator("[data-week='kw51']")).toContainText("–");
});

test("filters, selection, and themes stay consistent", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openDevjobs(page);
  await page.locator("select").selectOption("Design");
  await expect(page.locator("[data-week='kw50']")).toBeVisible();
  await expect(page.locator("[data-week='kw48']")).toHaveCount(0);
  await page.getByRole("button", { name: "KW 50" }).click();
  await expect(page.locator("[data-devjobs-days]")).toHaveText("KW 50 days");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.locator("[data-week='kw48']")).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole("button", { name: "Dark mode" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.locator("[data-devjobs-dashboard] svg").first()).toBeVisible();
  await page.getByRole("button", { name: "Light mode" }).click();
  await expect(page.locator("[data-devjobs-dashboard] svg").first()).toBeVisible();
});
