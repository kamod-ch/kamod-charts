import { expect, test } from "@playwright/test";

test("scrolly buttons, keyboard, and canton choice stay independent of the second story", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/?page=scrolly");
  const first = page.locator("[data-scrolly-story='fixture-a']");
  const second = page.locator("[data-scrolly-story='fixture-b']");
  await expect(first.locator("[data-scrolly-values]")).toContainText("2024 100");
  await expect(first).toHaveAttribute("data-scrolly-layout", "sticky");
  const chart = first.locator("[data-scrolly-chart-id='fixture-a-line']");
  await first.locator("[data-scrolly-next]").click();
  await first.locator("[data-scrolly-next]").click();
  await expect(first).toHaveAttribute("data-scrolly-step-active", "cantons");
  await expect(first).toHaveAttribute("data-scrolly-highlight", "BE");
  await expect(first.locator("[data-scrolly-table]")).toHaveAttribute(
    "data-scrolly-table",
    "cantons",
  );
  await expect(first.locator("[data-scrolly-table] caption")).toContainText("Kantonsvergleich");
  await expect(
    first.locator("[data-scrolly-table] [data-kamod-chart-active='true']"),
  ).toContainText("2026");
  await expect(first.locator("[data-scrolly-table]")).toContainText("Lücke");
  await expect(first.locator("[data-scrolly-table]")).toContainText("0");
  await first.locator("[data-scrolly-canton='ZH']").click();
  await expect(first).toHaveAttribute("data-scrolly-user-canton", "ZH");
  await expect(first.locator("[data-scrolly-values]")).toContainText("2026 90");
  await first.locator("[data-scrolly-prev]").click();
  await expect(first).toHaveAttribute("data-scrolly-user-canton", "ZH");
  await expect(second).toHaveAttribute("data-scrolly-step-active", "overall");
  await first.focus();
  await page.keyboard.press("Home");
  await expect(first).toHaveAttribute("data-scrolly-step-active", "overall");
  await expect(first).toHaveAttribute("data-scrolly-user-canton", "");
  await expect(chart).toBeVisible();
});

test("scrolly uses article flow on a short or narrow viewport and keeps missing data empty", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/?page=scrolly");
  const first = page.locator("[data-scrolly-story='fixture-a']");
  await expect(first).toHaveAttribute("data-scrolly-layout", "flow");
  await expect(first.getByRole("heading", { name: "Kantonsvergleich" })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1),
  ).toBe(false);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(first).toHaveAttribute("data-scrolly-layout", "flow");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1),
  ).toBe(false);
  await page.setViewportSize({ width: 768, height: 900 });
  await expect(first.getByRole("heading", { name: "Gesamtentwicklung" })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1),
  ).toBe(false);
  await page.setViewportSize({ width: 1280, height: 500 });
  await expect(first).toHaveAttribute("data-scrolly-layout", "flow");
  await page.goto("/?page=scrolly&empty=1");
  await expect(page.locator("[data-scrolly-missing]").first()).toHaveText("Keine Daten");
});

test("scrolly shows the end state immediately with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/?page=scrolly");
  const first = page.locator("[data-scrolly-story='fixture-a']");
  await expect(first).toHaveAttribute("data-reduced-motion", "true");
  await first.locator("[data-scrolly-next]").click();
  await first.locator("[data-scrolly-next]").click();
  await expect(first).toHaveAttribute("data-scrolly-step-active", "cantons");
  await expect(first.locator("[data-scrolly-values]")).toContainText("ZH 90");
  await expect(first.locator("[data-scrolly-table]")).toContainText("Lücke");
});

test("scrolling a step does not move focus", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/?page=scrolly");
  const first = page.locator("[data-scrolly-story='fixture-a']");
  await first.locator("[data-scrolly-next]").focus();
  const before = await page.evaluate(() =>
    document.activeElement?.getAttribute("data-scrolly-next"),
  );
  await first.locator("[data-scrolly-step='cantons']").scrollIntoViewIfNeeded();
  await expect(first).toHaveAttribute("data-scrolly-step-active", "cantons");
  const after = await page.evaluate(() =>
    document.activeElement?.getAttribute("data-scrolly-next"),
  );
  expect(after).toBe(before);
});
