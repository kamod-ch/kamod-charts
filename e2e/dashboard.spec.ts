import { expect, test } from "@playwright/test";

test("dashboard synchronizes zoom and reflows on container resize", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 900 });
  await page.goto("/?page=dashboard");
  const first = page.locator('[data-kamod-dashboard-panel="fine"] [data-kamod-chart-surface]');
  const second = page.locator('[data-kamod-dashboard-panel="coarse"] [data-kamod-chart-surface]');
  const axes = page.locator("[data-kamod-chart-x-axis]");
  await expect(first).toBeVisible();
  await expect(second).toBeVisible();
  await expect.poll(async () => Number(await first.getAttribute("width"))).toBeGreaterThan(300);
  const initial = await axes.allTextContents();
  expect(initial[0]).toBe(initial[1]);
  expect((await first.boundingBox())?.y).toBe((await second.boundingBox())?.y);
  await second.focus();
  await page.keyboard.press("Alt+=");
  await expect.poll(async () => (await axes.allTextContents())[0]).not.toBe(initial[0]);
  expect((await axes.allTextContents())[0]).toBe((await axes.allTextContents())[1]);
  await first.focus();
  await page.keyboard.press("r");
  await expect.poll(async () => (await axes.allTextContents())[1]).toBe(initial[1]);
  await page.getByRole("button", { name: "Resize dashboard" }).click();
  await expect(first).toHaveAttribute("width", "480");
  await expect(second).toHaveAttribute("width", "480");
  expect((await second.boundingBox())!.y).toBeGreaterThan((await first.boundingBox())!.y);
});
