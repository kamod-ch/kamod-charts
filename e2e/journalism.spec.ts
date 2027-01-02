import { expect, test } from "@playwright/test";

const open = async (page: import("@playwright/test").Page, width: number) => {
  await page.setViewportSize({ width, height: 1100 });
  await page.goto("/?page=journalism");
  await expect(page.getByText("Fiktive Testdaten · drei Kantone").first()).toBeVisible();
};

for (const width of [320, 390, 768]) {
  test(`journalism pilot stays readable at ${width}px`, async ({ page }) => {
    await open(page, width);
    const first = page.locator("[data-charging-article='fixture-a']");
    await expect(first.locator("h2").first()).toHaveText(
      "Wie entwickelt sich die Ladeinfrastruktur?",
    );
    await expect(first.locator("[data-canton='ZH']")).toBeVisible();
    await expect(first.locator("[data-visual-table-key='ZH']")).toContainText("90");
    await expect(first.locator("[data-completeness-note]")).toContainText("2 von 3");
    await expect(first.locator("[data-kamod-editorial-chart]")).not.toContainText("80");
  });
}

test("canton filter updates trend and keeps ranking and the second article isolated", async ({
  page,
}) => {
  await open(page, 768);
  const first = page.locator("[data-charging-article='fixture-a']");
  const second = page.locator("[data-charging-article='fixture-b']");
  await first.locator("[data-canton='BE']").click();
  await expect(first.locator("[data-kamod-editorial-filter]")).toContainText("Bern");
  await expect(first.locator("[data-completeness-note]")).toContainText("2025");
  await expect(first.locator("[data-visual-table-key='ZH']")).toContainText("90");
  await expect(second.locator("[data-kamod-editorial-filter]")).toContainText("Alle Kantone");
  await first.locator("[data-canton='reset']").click();
  await expect(first.locator("[data-kamod-editorial-filter]")).toContainText("Alle Kantone");
  await first.locator("[data-canton='TI']").focus();
  await page.keyboard.press("Enter");
  await expect(first.locator("[data-kamod-editorial-filter]")).toContainText("Tessin");
  await first.locator("[data-canton='ZH']").hover();
  await expect(first.locator("[data-kamod-editorial-filter]")).toContainText("Tessin");
});
