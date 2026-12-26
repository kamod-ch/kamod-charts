import { expect, test } from "@playwright/test";

test("composed charts share a row, resize, and stay independent", async ({ page }) => {
  await page.goto("/?page=composed");
  const primary = page.getByTestId("primary");
  const bar = primary.locator("[data-kamod-chart-bar]").first();
  const box = await bar.boundingBox();
  if (!box) {
    throw new Error("expected a bar");
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(primary.locator("[data-kamod-chart-tooltip]")).toContainText("Calls");
  await expect(
    primary.locator("[data-kamod-chart-table-row][data-kamod-chart-active='true']"),
  ).toContainText(/Jan|Feb|Mar/);
  await expect(page.getByTestId("secondary").locator("[data-kamod-chart-tooltip]")).toHaveCount(0);

  const surface = primary.locator("[data-kamod-chart-surface]");
  await surface.focus();
  await page.keyboard.press("Home");
  const row = primary.locator("[data-kamod-chart-table-row][data-kamod-chart-active='true']");
  await expect(row).toContainText("Jan");
  await expect(primary.locator("[data-kamod-chart-tooltip]")).toContainText("Jan");

  await page.getByTestId("widen").click();
  await expect(surface).toHaveAttribute("width", "800");
  await expect(page.getByTestId("secondary").locator("[data-kamod-chart-surface]")).toHaveAttribute(
    "width",
    "480",
  );
  await expect(page.getByTestId("empty")).toContainText("Keine Daten verfügbar");
});
