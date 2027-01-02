import { expect, test } from "@playwright/test";

test("multi-pane charts share plot width, selection and keyboard zoom", async ({ page }) => {
  await page.goto("/?page=multi-pane");
  const first = page.locator('[data-kamod-chart-pane="fine"] [data-kamod-chart-surface]');
  const second = page.locator('[data-kamod-chart-pane="coarse"] [data-kamod-chart-surface]');
  const axes = page.locator("[data-kamod-chart-x-axis]");
  await expect(first).toBeVisible();
  await expect(second).toBeVisible();
  await expect(first).toHaveAttribute("data-kamod-plot-x", "64");
  await expect(second).toHaveAttribute("data-kamod-plot-x", "64");
  const initial = await axes.allTextContents();
  expect(initial[0]).toEqual(initial[1]);
  const plot = await first.boundingBox();
  if (!plot) throw new Error("Missing plot");
  await page.mouse.move(plot.x + plot.width * 0.47, plot.y + plot.height * 0.45);
  await expect(page.locator("[data-kamod-chart-tooltip]")).toHaveCount(2);
  await second.focus();
  await page.keyboard.press("Alt+=");
  await expect.poll(async () => (await axes.allTextContents())[0]).not.toBe(initial[0]);
  expect((await axes.allTextContents())[0]).toEqual((await axes.allTextContents())[1]);
  await first.focus();
  await page.keyboard.press("r");
  await expect.poll(async () => (await axes.allTextContents())[1]).toBe(initial[1]);
  await page.getByRole("button", { name: "Resize panels" }).click();
  await expect(first).toHaveAttribute("width", "480");
  await expect(second).toHaveAttribute("width", "480");
});
