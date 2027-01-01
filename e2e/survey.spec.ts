import { expect, test } from "@playwright/test";

test("survey bars keep original counts, diverging view, and host intervals", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 1400 });
  await page.goto("/?page=survey");
  const root = page.getByTestId("survey-fixture");
  await expect(root.locator("[data-kamod-survey]")).toHaveAttribute("data-survey-view", "share");
  await expect(root.locator("[data-survey-change]")).toHaveText("+4 Prozentpunkte");
  await expect(root.locator('[data-survey-option="transit:unknown"]')).toContainText("16");
  await expect(root.locator('[data-survey-option="transit:missing"]')).toContainText("8");
  await expect(root.locator("[data-survey-csv]")).toContainText(
    "Neutral,neutral,38,0.19,value,200",
  );
  await root.locator('[data-survey-view-set="diverging"]').click();
  await expect(root.locator("[data-kamod-survey]")).toHaveAttribute(
    "data-survey-view",
    "diverging",
  );
  await expect(root.locator('[data-survey-option="transit:neutral"]')).toHaveAttribute(
    "data-count",
    "38",
  );
  await expect(root.locator('[data-interval-key="point"]')).toHaveAttribute(
    "data-interval-status",
    "point",
  );
  await expect(root.locator('[data-interval-key="point"]')).toContainText("kein Intervall");
  await expect(root.locator('[data-interval-key="bad"]')).toHaveAttribute(
    "data-interval-status",
    "invalid",
  );
  await expect(root.locator('[data-interval-key="swing"]')).toHaveAttribute("data-estimate", "-4");
  await expect(root.locator("[data-survey-interval-meta]")).toContainText("95%");
});

test("survey stays readable at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 1200 });
  await page.goto("/?page=survey");
  const root = page.getByTestId("survey-fixture");
  await expect(root.locator("[data-kamod-survey-table]")).toBeVisible();
  await expect(root.locator("[data-kamod-survey-interval-table]")).toBeVisible();
});
