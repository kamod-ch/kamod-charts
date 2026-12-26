import { expect, test } from "@playwright/test";

const hoverPoint = async (page: import("@playwright/test").Page) => {
  const circle = page.locator("circle[data-kamod-chart-key='y::s:b']");
  await expect(circle).toHaveCount(1);
  const box = await circle.boundingBox();
  if (!box) {
    throw new Error("expected the circle box");
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator("[data-kamod-chart-tooltip]")).toContainText("60");
};

test("hover selects a scatter point and clears it when that point disappears", async ({ page }) => {
  await page.goto("/?page=scatter-hit");
  await hoverPoint(page);
  await page.getByTestId("drop-active").click();
  await expect(page.locator("[data-kamod-chart-tooltip]")).toHaveCount(0);
  await expect(page.locator("circle[data-kamod-chart-key='y::s:b']")).toHaveCount(0);
  await expect(page.locator("[data-kamod-chart-active]")).toHaveCount(0);
});

test.describe("high DPI", () => {
  test.use({
    deviceScaleFactor: 2,
    viewport: { width: 900, height: 700 },
  });

  test("a high-DPI pointer still selects the circle under the cursor", async ({ page }) => {
    await page.goto("/?page=scatter-hit");
    await hoverPoint(page);
  });
});
