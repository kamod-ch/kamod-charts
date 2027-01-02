import { expect, test } from "@playwright/test";

const widths = [640, 320, 960] as const;

test("each point keeps the same row after resize, and the right edge is the last point", async ({
  page,
}) => {
  await page.goto("/?page=geometry");
  const surface = page.locator("[data-kamod-chart-surface]");
  const label = page.locator("[data-kamod-chart-tooltip-label]");

  for (const width of widths) {
    await page.getByTestId(`geometry-${width}`).click();
    await expect(surface).toHaveAttribute("data-kamod-plot-width", String(width - 64));
    const box = await surface.boundingBox();
    expect(box).not.toBeNull();
    const plotX = Number(await surface.getAttribute("data-kamod-plot-x"));
    const plotY = Number(await surface.getAttribute("data-kamod-plot-y"));
    const plotWidth = Number(await surface.getAttribute("data-kamod-plot-width"));
    const plotHeight = Number(await surface.getAttribute("data-kamod-plot-height"));
    const scale = box!.width / width;
    const midY = box!.y + (plotY + plotHeight / 2) * scale;
    const labels = ["0", "1", "2"];

    for (const [index, text] of labels.entries()) {
      const ratio = index / (labels.length - 1);
      await page.mouse.move(box!.x + (plotX + ratio * plotWidth) * scale, midY);
      await expect(label).toHaveText(text);
    }

    await page.mouse.move(0, 0);
    await expect(label).toHaveCount(0);
    const pressKey = (key: string) =>
      surface.evaluate((node, nextKey) => {
        node.dispatchEvent(new KeyboardEvent("keydown", { key: nextKey, bubbles: true }));
      }, key);
    await pressKey("Home");
    await expect(label).toHaveText("0");
    await pressKey("ArrowRight");
    await expect(label).toHaveText("1");
    await pressKey("End");
    await expect(label).toHaveText("2");

    await page.mouse.move(box!.x + (plotX + plotWidth - 1) * scale, midY);
    await expect(label).toHaveText("2");
    expect(await surface.evaluate((node) => node.outerHTML.includes("NaN"))).toBe(false);
  }
});
