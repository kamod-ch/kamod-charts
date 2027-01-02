import { expect, test } from "@playwright/test";

for (const renderer of ["svg", "canvas"] as const) {
  test(`private integrated ${renderer} scatter probe renders and selects the same workload`, async ({
    page,
  }) => {
    await page.goto(`/?page=scatter-integrated&renderer=${renderer}&points=100`);
    const root = page.locator("[data-probe-renderer]");
    const chart = page.locator("[data-kamod-chart-surface]");
    await expect(chart).toBeVisible();
    if (renderer === "svg") {
      await expect(page.locator("[data-kamod-chart-scatter-series] > circle")).toHaveCount(200);
      await expect(page.locator("canvas")).toHaveCount(0);
    } else {
      await expect(page.locator('[data-probe-painted="100"]')).toHaveCount(2);
      await expect(page.locator("[data-kamod-chart-scatter-series] > circle")).toHaveCount(0);
    }
    await page.getByTestId("scatter-probe-update").click();
    await expect(root).toHaveAttribute("data-probe-seed", "101");
    const rect = await chart.boundingBox();
    if (!rect) throw new Error("Missing chart bounds");
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await expect(root).not.toHaveAttribute("data-probe-selection", "none");
    await expect(page.locator("[data-kamod-chart-tooltip]")).toBeVisible();
    await chart.focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("[data-kamod-chart-tooltip]")).toBeVisible();
  });
}

for (const renderer of ["svg", "canvas"] as const) {
  test(`controlled ${renderer} comparison fixture confirms exact tooltip index and plot extent`, async ({
    page,
  }) => {
    await page.goto(
      `/?page=scatter-integrated&protocol=comparison&renderer=${renderer}&points=100`,
    );
    const root = page.locator("[data-probe-comparison]");
    const chart = page.locator("[data-kamod-chart-surface]");
    await expect(chart).toHaveAttribute("data-kamod-plot-width", "896");
    await expect(chart).toHaveAttribute("data-kamod-plot-height", "272");
    await expect(root).toHaveAttribute("data-probe-seed", "100");
    await page.getByTestId("scatter-probe-update").click();
    await expect(root).toHaveAttribute("data-probe-seed", "101");
    await page.getByTestId("scatter-probe-select").click();
    await expect(root).toHaveAttribute("data-probe-selection", "75");
    await expect(page.locator('[data-probe-tooltip-index="75"]')).toBeVisible();
    if (renderer === "canvas")
      await expect(page.locator('[data-probe-active="75"]')).toHaveCount(1);
    else
      await expect(
        page.locator('[data-kamod-chart-scatter-series] circle[data-kamod-chart-active="true"]'),
      ).toHaveCount(1);
    await page.getByTestId("scatter-probe-update").click();
    await expect(root).toHaveAttribute("data-probe-selection", "none");
    await expect(page.locator("[data-probe-tooltip-index]")).toHaveCount(0);
  });
}
