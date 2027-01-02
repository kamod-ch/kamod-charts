import { expect, test } from "@playwright/test";

test("png export keeps raster size, ink, transparency, and unique svg clips", async ({ page }) => {
  await page.goto("/?page=export");
  await page.getByTestId("export-png").click();
  const result = page.getByTestId("export-result");
  await expect(result).toHaveAttribute("data-error", "");
  await expect(result).toHaveAttribute("data-pixel-width", "200");
  await expect(result).toHaveAttribute("data-pixel-height", "80");
  await expect(result).toHaveAttribute("data-alpha", "255");
  await expect(result).toHaveAttribute("data-clear-alpha", "0");
  await expect(result).toHaveAttribute("data-svg-mark", "true");
  await expect(result).toHaveAttribute("data-clip-ids", "unique");
  const red = Number(await result.getAttribute("data-red"));
  expect(red).toBeGreaterThan(200);
});
