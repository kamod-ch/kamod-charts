import { expect, test } from "@playwright/test";

test("private canvas probe records two runs", async ({ page }) => {
  test.setTimeout(120_000);
  const runs: string[] = [];
  for (const _run of [1, 2]) {
    await page.goto("/?page=canvas-probe");
    const probe = page.getByTestId("canvas-probe");
    await expect(probe).not.toHaveText("running", { timeout: 90_000 });
    runs.push((await probe.textContent()) ?? "");
  }
  await page.evaluate((value) => {
    (window as unknown as { __canvasRuns?: string[] }).__canvasRuns = value;
  }, runs);
  expect(runs).toHaveLength(2);
  expect(runs[0]).toContain("2000");
  expect(runs[1]).toContain("10000");
});
