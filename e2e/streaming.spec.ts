import { expect, test } from "@playwright/test";

test("streaming fixture supports pause and resume", async ({ page }) => {
  await page.goto("/?page=streaming");
  await expect(page.getByTestId("streaming-fixture")).toBeVisible();
  await page.getByTestId("stream-pause").click();
  await expect(page.locator("[data-kamod-chart-surface]").first()).toBeVisible();
  await page.getByTestId("stream-live").click();
});

test("scripted stream pauses, reports eviction, and resumes", async ({ page }) => {
  await page.goto("/?page=streaming&source=scripted");
  const append = page.getByTestId("stream-append");
  for (let index = 0; index < 4; index += 1) {
    await append.click();
  }
  await expect(page.getByTestId("stream-count")).toHaveText("4");
  await expect(page.getByTestId("stream-newest")).toHaveText("100");

  await page.getByTestId("stream-pause").click();
  await append.click();
  await expect(page.getByTestId("stream-truncated")).toBeVisible();
  await expect(page.getByTestId("stream-count")).toHaveText("4");
  await expect(page.getByTestId("stream-newest")).toHaveText("100");

  await page.getByTestId("stream-live").click();
  await expect(page.getByTestId("stream-truncated")).toHaveCount(0);
  await expect(page.getByTestId("stream-newest")).toHaveText("110");
});
