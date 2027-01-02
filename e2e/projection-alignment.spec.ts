import { expect, test } from "@playwright/test";

const centerX = async (locator: ReturnType<import("@playwright/test").Page["locator"]>) => {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return box!.x + box!.width / 2;
};

test("grouped bars, line, tick, and crosshair share a band midpoint", async ({ page }) => {
  await page.goto("/?page=projection");
  const surface = page.locator("[data-kamod-chart-surface]");
  await expect(surface).toBeVisible();

  const measure = async (index: number) => {
    const label = `c${index}`;
    const tick = await centerX(
      page.locator("[data-kamod-chart-x-axis] [data-kamod-chart-tick] line").nth(index),
    );
    const line = await centerX(page.locator("[data-kamod-chart-line-series] circle").nth(index));
    const bars = page.locator(`[data-kamod-chart-bar][data-kamod-chart-key$="::${label}"]`);
    const count = await bars.count();
    expect(count).toBeGreaterThan(1);
    const spans = [];
    for (let barIndex = 0; barIndex < count; barIndex += 1) {
      const box = await bars.nth(barIndex).boundingBox();
      expect(box).not.toBeNull();
      spans.push(box!);
    }
    const groupCenter =
      (Math.min(...spans.map((box) => box.x)) +
        Math.max(...spans.map((box) => box.x + box.width))) /
      2;
    expect(Math.abs(groupCenter - tick)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(line - tick)).toBeLessThanOrEqual(0.5);
    return tick;
  };

  const firstTick = await measure(0);
  await measure(6);
  await measure(11);

  await surface.evaluate((node) => {
    node.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
  });
  const crosshair = await centerX(page.locator("[data-kamod-chart-crosshair] line").first());
  expect(Math.abs(crosshair - firstTick)).toBeLessThanOrEqual(0.5);
});
