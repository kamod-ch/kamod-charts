import { expect, test, type Page } from "@playwright/test";

const basePath = "/kamod-charts/";
const restoredIds = [
  "bar-sized-vertical",
  "bar-horizontal-labels",
  "bar-grouped-legend",
  "bar-stacked",
  "bar-signed-fill",
  "bar-value-labels",
  "bar-stacked-compact",
  "bar-carrier-mtd",
  "histogram-latency",
  "scrollytelling",
  "monitoring-demo",
  "composed-recruiting",
] as const;

async function openGallery(page: Page) {
  const response = await page.goto(basePath);
  expect(response?.ok()).toBeTruthy();
  await expect(page.getByRole("heading", { name: "Every chart. Every state." })).toBeVisible();
}

test.describe("docs gallery", () => {
  test("restores every catalog card under the published base path", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => {
      consoleErrors.push(error.message);
    });

    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const cards = page.locator("[data-gallery-id]");
    await expect(cards).toHaveCount(44);
    await expect(page.getByText("Showing 44 examples")).toBeVisible();
    await expect(page.getByText("44 total")).toBeVisible();
    await expect(page.getByText("Preview unavailable.")).toHaveCount(0);

    for (const id of restoredIds) {
      const card = page.locator(`[data-gallery-id="${id}"]`);
      await expect(card.locator("svg").first()).toBeVisible();
    }

    await expect(page.locator("[data-kamod-monitoring-gallery] svg")).toHaveCount(3);
    expect(consoleErrors).toEqual([]);
  });

  test("filters, search, empty state, and reset follow the catalog", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    await page.getByRole("button", { name: "Bar", exact: true }).click();
    const barCards = page.locator('[data-gallery-kind="bar"]');
    const barCount = await barCards.count();
    expect(barCount).toBeGreaterThan(0);
    await expect(page.locator("[data-gallery-id]")).toHaveCount(barCount);
    await expect(page.getByText(`Showing ${barCount} examples`)).toBeVisible();

    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.locator("[data-gallery-id]")).toHaveCount(44);

    await page.getByLabel("Filter examples").fill("zzzz-no-such-chart");
    await expect(page.locator("[data-gallery-empty]")).toBeVisible();
    await expect(page.locator("[data-gallery-id]")).toHaveCount(0);
    await expect(page.getByText("Showing 0 examples")).toBeVisible();

    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.locator("[data-gallery-id]")).toHaveCount(44);
    await expect(page.getByLabel("Filter examples")).toHaveValue("");
  });

  test("direct gallery anchors and example links resolve", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${basePath}#bar-sized-vertical`);
    const card = page.locator("#bar-sized-vertical");
    await expect(card).toBeVisible();
    await expect(card.locator("svg").first()).toBeVisible();

    await card.getByRole("link", { name: "View example" }).click();
    await expect(page).toHaveURL(/\/kamod-charts\/charts\/bar#sized-vertical$/);
    await expect(page.locator("#sized-vertical")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sized vertical bars" })).toBeVisible();
  });

  test("light and dark themes keep charts visible", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const html = page.locator("html");
    await page.getByRole("button", { name: "Dark mode" }).click();
    await expect(html).toHaveClass(/dark/);
    await expect(page.locator("[data-gallery-id='line-basic'] svg").first()).toBeVisible();

    await page.getByRole("button", { name: "Light mode" }).click();
    await expect(html).not.toHaveClass(/dark/);
    await expect(page.locator("[data-gallery-id='line-basic'] svg").first()).toBeVisible();
  });

  test("activity calendar stays inside its gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#calendar-activity");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(card.locator("[data-kamod-calendar-month]").first()).toHaveText("Jan");
    await expect(card.locator("[data-kamod-calendar-legend]")).toContainText("Missing");

    const cardBox = await card.boundingBox();
    const svgBox = await svg.boundingBox();
    expect(cardBox).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
    expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
  });

  test("API latency box plot stays inside its gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#box-latency");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(card.locator("[data-kamod-box-label]").first()).toHaveText("Mon");
    await expect(card.locator("[data-kamod-box-status]")).toContainText("median");

    const cardBox = await card.boundingBox();
    const svgBox = await svg.boundingBox();
    expect(cardBox).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
    expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
  });

  test("storage sunburst stays inside its gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#sunburst-storage");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(card.locator("[data-kamod-sunburst-center-label]")).toHaveText("Disk");
    await expect(card.locator("[data-kamod-sunburst-list]")).toContainText("Logs");

    const cardBox = await card.boundingBox();
    const svgBox = await svg.boundingBox();
    expect(cardBox).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
    expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
  });

  test("synthetic session candlestick stays inside its gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#candlestick-session");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(card.locator("[data-kamod-candlestick-candle]")).toHaveCount(4);
    await expect(card.locator("[data-kamod-candlestick-tip]")).toContainText("open");

    const cardBox = await card.boundingBox();
    const svgBox = await svg.boundingBox();
    expect(cardBox).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
    expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
  });

  test("folder sizes treemap stays inside its gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#treemap-storage");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(card.locator("[data-kamod-treemap-tile][data-id='app']")).toHaveAttribute(
      "data-value",
      "4",
    );
    await expect(card.locator("[data-kamod-treemap-list]")).toContainText("Cache");

    const cardBox = await card.boundingBox();
    const svgBox = await svg.boundingBox();
    expect(cardBox).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
    expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
  });

  test("devjobs recruiting stays inside its gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#devjobs-dashboard");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(card.getByRole("button", { name: "Calls" })).toBeVisible();
    await expect(card.getByRole("button", { name: "Rate" })).toBeVisible();
    await expect(card.locator("[data-kamod-chart-x-axis]")).toContainText("KW 48");
    await expect(card.locator("[data-kamod-chart-x-axis]")).toContainText("KW 49");
    await expect(card.locator("[data-kamod-chart-x-axis]")).toContainText("KW 50");
    await expect(card.locator("[data-kamod-chart-x-axis]")).toContainText("KW 51");

    const cardBox = await card.boundingBox();
    const svgBox = await svg.boundingBox();
    const tableBox = await card.locator("[data-kamod-chart-data-table-clip]").boundingBox();
    expect(cardBox).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
    expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
    expect(tableBox?.height ?? 0).toBeLessThanOrEqual(2);
  });

  test("charging scrollytelling stays inside its gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#scrollytelling");
    await card.scrollIntoViewIfNeeded();
    const story = card.locator("[data-scrolly-story='gallery']");
    await expect(story).toHaveAttribute("data-scrolly-layout", "flow");
    await expect(story).toHaveAttribute("data-scrolly-compact", "true");
    await expect(story.locator("[data-scrolly-indicator]")).toContainText("Gesamtentwicklung");
    await story.locator("[data-scrolly-next]").click();
    await expect(story).toHaveAttribute("data-scrolly-step-active", "gap-2025");
    await expect(story.locator("[data-scrolly-step='gap-2025']")).toBeVisible();

    const cardBox = await card.boundingBox();
    const svg = card.locator("svg").first();
    const svgBox = await svg.boundingBox();
    expect(cardBox).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(cardBox!.height).toBeLessThan(900);
    expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
    expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
  });

  test("monitoring dashboard stays inside its gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#monitoring-demo");
    await card.scrollIntoViewIfNeeded();
    await expect(card.getByText("CPU", { exact: true })).toBeVisible();
    await expect(card.getByText("RAM", { exact: true })).toBeVisible();
    await expect(card.getByText("Network", { exact: true })).toBeVisible();
    await expect(card.getByText("36%", { exact: true })).toBeVisible();
    await expect(card.getByText("53%", { exact: true })).toBeVisible();
    await expect(card.locator("[data-kamod-monitoring-gallery] svg")).toHaveCount(3);
    await expect(card.locator("[data-kamod-chart-tick]")).toHaveCount(0);

    const cardBox = await card.boundingBox();
    expect(cardBox).toBeTruthy();
    for (const svg of await card.locator("svg").all()) {
      const svgBox = await svg.boundingBox();
      expect(svgBox).toBeTruthy();
      expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
      expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
      expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
    }
  });

  test("latency heatmap stays inside its gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#heatmap-latency");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(
      card.locator("[data-kamod-chart-cell][data-x='10'][data-y='Mon']"),
    ).toHaveAttribute("data-value", "80");
    await expect(card.locator("[data-kamod-chart-heatmap-status]")).toContainText("Mon");
    await expect(card.locator("[data-kamod-chart-heatmap-x]").first()).toHaveText("9");

    const cardBox = await card.boundingBox();
    const svgBox = await svg.boundingBox();
    expect(cardBox).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
    expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
  });

  test("quality radar stays inside its gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#radar-quality");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(
      card.locator("[data-kamod-chart-radar-label][data-category='Speed']"),
    ).toContainText("Speed");
    await expect(card.locator("[data-kamod-chart-radar-status]")).toContainText("Clarity");
    await expect(card.locator("[data-kamod-chart-radar-list]")).toContainText("Speed");
    await expect(card.locator("[data-kamod-chart-radar-list]")).toContainText("3");

    const cardBox = await card.boundingBox();
    const svgBox = await svg.boundingBox();
    const speedBox = await card
      .locator("[data-kamod-chart-radar-label][data-category='Speed']")
      .boundingBox();
    expect(cardBox).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(speedBox).toBeTruthy();
    expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
    expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
    expect(speedBox!.x + speedBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
  });

  test("storage radial stays inside its gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#radial-storage");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(card.locator("[data-kamod-chart-series-id='laptop']")).toHaveAttribute(
      "data-value",
      "72",
    );
    await expect(card.locator("[data-kamod-chart-radial-status]")).toContainText("Laptop");
    await expect(card.locator("[data-kamod-chart-legend-item]").first()).toContainText("72");

    const cardBox = await card.boundingBox();
    const svgBox = await svg.boundingBox();
    expect(cardBox).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
    expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
  });

  test("syncding gauge stays inside its gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#gauge-syncding");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(card.locator("[role='meter']")).toHaveAttribute("aria-valuenow", "75");
    await expect(card.locator("[data-kamod-chart-gauge-value-text]")).toHaveText("75 %");
    await expect(card.locator("[data-kamod-gauge-status]")).toContainText("in range");

    const cardBox = await card.boundingBox();
    const svgBox = await svg.boundingBox();
    expect(cardBox).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
    expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
  });

  test("basic revenue line stays inside its gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#line-basic");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(card.locator("[data-kamod-chart-x-axis]")).toContainText("Jan");
    await expect(card.locator("[data-kamod-chart-x-axis]")).toContainText("Jun");
    await expect(card.locator("[data-kamod-chart-y-axis]")).toContainText("30k");
    await expect(card.locator("circle")).toHaveCount(6);

    const cardBox = await card.boundingBox();
    const svgBox = await svg.boundingBox();
    const firstPoint = await card.locator("circle").first().boundingBox();
    const lastPoint = await card.locator("circle").last().boundingBox();
    expect(cardBox).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(firstPoint).toBeTruthy();
    expect(lastPoint).toBeTruthy();
    expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
    expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
    expect(firstPoint!.y + firstPoint!.height).toBeLessThan(svgBox!.y + svgBox!.height - 8);
    expect(lastPoint!.y).toBeGreaterThan(svgBox!.y + 4);
  });

  test("custom palette stays inside its gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#bar-colors");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(card.getByRole("button", { name: "Deploys" })).toBeVisible();
    await expect(card.getByRole("button", { name: "Failures" })).toBeVisible();
    await expect(card.locator("[data-kamod-chart-x-axis]")).toContainText("Mon");
    await expect(card.locator("[data-kamod-chart-x-axis]")).toContainText("Sun");

    const cardBox = await card.boundingBox();
    const svgBox = await svg.boundingBox();
    expect(cardBox).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
    expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
  });

  test("latency histogram stays inside its gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#histogram-latency");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(card.locator("[data-kamod-chart-x-axis]")).toContainText("12");
    await expect(card.locator("[data-kamod-chart-x-axis]")).toContainText("369");
    await expect(card.getByText("41 samples · 2 skipped · latency in ms")).toBeVisible();

    const cardBox = await card.boundingBox();
    const svgBox = await svg.boundingBox();
    const ticks = card.locator("[data-kamod-chart-x-axis] text");
    await expect(ticks).toHaveCount(8);
    for (let index = 0; index < 8; index += 1) {
      const tickBox = await ticks.nth(index).boundingBox();
      expect(tickBox).toBeTruthy();
      expect(tickBox!.x).toBeGreaterThanOrEqual(svgBox!.x - 1);
      expect(tickBox!.x + tickBox!.width).toBeLessThanOrEqual(svgBox!.x + svgBox!.width + 1);
      expect(tickBox!.y + tickBox!.height).toBeLessThanOrEqual(svgBox!.y + svgBox!.height + 1);
    }

    expect(cardBox).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
    expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
  });

  test("rose chart stays inside its gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#pie-rose");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(card.getByRole("button", { name: "North" })).toBeVisible();
    await expect(card.getByRole("button", { name: "Central" })).toBeVisible();
    await expect(card.locator("[data-kamod-chart-pie-rose]")).toHaveCount(1);
    await expect(card.locator("[data-kamod-chart-pie-segment]")).toHaveCount(5);

    const cardBox = await card.boundingBox();
    const svgBox = await svg.boundingBox();
    const north = await card.locator("path[data-kamod-chart-key='s:North']").boundingBox();
    expect(cardBox).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(north).toBeTruthy();
    expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
    expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
    expect(north!.width).toBeGreaterThan(100);
    expect(north!.height).toBeGreaterThan(100);
  });

  test("empty line chart stays inside its gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#line-empty");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(card.locator("[data-kamod-chart-empty-frame]")).toHaveCount(1);
    await expect(card.getByText("Keine Daten verfügbar")).toBeVisible();
    await expect(card.locator("[data-kamod-chart-x-axis]")).toHaveCount(0);

    const cardBox = await card.boundingBox();
    const svgBox = await svg.boundingBox();
    const frameBox = await card.locator("[data-kamod-chart-empty-frame]").boundingBox();
    const labelBox = await card.locator("[data-kamod-chart-empty-label]").boundingBox();
    expect(cardBox).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(frameBox).toBeTruthy();
    expect(labelBox).toBeTruthy();
    expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
    expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
    expect(frameBox!.x).toBeGreaterThanOrEqual(svgBox!.x + 8);
    expect(frameBox!.y).toBeGreaterThanOrEqual(svgBox!.y + 8);
    expect(frameBox!.x + frameBox!.width).toBeLessThanOrEqual(svgBox!.x + svgBox!.width - 8);
    expect(frameBox!.y + frameBox!.height).toBeLessThanOrEqual(svgBox!.y + svgBox!.height - 8);
    expect(
      Math.abs(labelBox!.x + labelBox!.width / 2 - (svgBox!.x + svgBox!.width / 2)),
    ).toBeLessThan(4);
    expect(
      Math.abs(labelBox!.y + labelBox!.height / 2 - (svgBox!.y + svgBox!.height / 2)),
    ).toBeLessThan(4);
  });

  test("horizontal category bars stay inside their gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#bar-horizontal-labels");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(card.locator("[data-kamod-chart-y-axis]")).toContainText("Organic");
    await expect(card.locator("[data-kamod-chart-bar]")).toHaveCount(5);

    const cardBox = await card.boundingBox();
    const svgBox = await svg.boundingBox();
    const labels = card.locator("[data-kamod-chart-y-axis] text");
    await expect(labels).toHaveCount(5);
    expect(cardBox).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
    expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
    for (let index = 0; index < 5; index += 1) {
      const labelBox = await labels.nth(index).boundingBox();
      expect(labelBox).toBeTruthy();
      expect(labelBox!.x).toBeGreaterThanOrEqual(svgBox!.x - 1);
      expect(labelBox!.x + labelBox!.width).toBeLessThanOrEqual(svgBox!.x + svgBox!.width + 1);
    }
  });

  test("grouped legend labels stay readable", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openGallery(page);

    const card = page.locator("#bar-grouped-legend");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(card.locator("[data-kamod-chart-legend-item]")).toHaveCount(2);
    await expect(card.locator("[data-kamod-chart-value-label]")).toHaveCount(0);

    const ticks = card.locator("[data-kamod-chart-x-axis] text");
    await expect(ticks).toHaveCount(4);
    await expect(ticks.nth(2)).toHaveAttribute("transform", "rotate(-45)");
    const svgBox = await svg.boundingBox();
    expect(svgBox).toBeTruthy();
    for (let index = 0; index < 4; index += 1) {
      const box = await ticks.nth(index).boundingBox();
      expect(box).toBeTruthy();
      expect(box!.x).toBeGreaterThanOrEqual(svgBox!.x - 1);
      expect(box!.x + box!.width).toBeLessThanOrEqual(svgBox!.x + svgBox!.width + 1);
      expect(box!.y + box!.height).toBeLessThanOrEqual(svgBox!.y + svgBox!.height + 1);
    }
  });

  test("signed fill labels stay outside their bars", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#bar-signed-fill");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(card.locator("[data-kamod-chart-value-label]")).toHaveCount(6);
    await expect(card.locator("[data-kamod-chart-value-label]").nth(1)).toHaveText("−11");

    const bars = card.locator("[data-kamod-chart-bar]");
    const labels = card.locator("[data-kamod-chart-value-label]");
    const febBar = await bars.nth(1).boundingBox();
    const febLabel = await labels.nth(1).boundingBox();
    const janBar = await bars.nth(0).boundingBox();
    const janLabel = await labels.nth(0).boundingBox();
    const svgBox = await svg.boundingBox();
    expect(febBar).toBeTruthy();
    expect(febLabel).toBeTruthy();
    expect(janBar).toBeTruthy();
    expect(janLabel).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(febLabel!.y).toBeGreaterThanOrEqual(febBar!.y + febBar!.height - 1);
    expect(janLabel!.y + janLabel!.height).toBeLessThanOrEqual(janBar!.y + 1);
    expect(febLabel!.y + febLabel!.height).toBeLessThanOrEqual(svgBox!.y + svgBox!.height + 1);
    expect(janLabel!.y).toBeGreaterThanOrEqual(svgBox!.y - 1);
    const febTick = card.locator("[data-kamod-chart-x-axis] text").nth(1);
    const febTickBox = await febTick.boundingBox();
    expect(febTickBox).toBeTruthy();
    expect(febLabel!.y + febLabel!.height).toBeLessThanOrEqual(febTickBox!.y - 1);
  });

  test("hiring funnel stays inside its gallery card", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#funnel-hiring");
    await card.scrollIntoViewIfNeeded();
    const svg = card.locator("svg").first();
    await expect(svg).toBeVisible();
    await expect(card.locator("[data-kamod-chart-funnel-value]").nth(1)).toHaveText("200 · 20%");

    const cardBox = await card.boundingBox();
    const svgBox = await svg.boundingBox();
    expect(cardBox).toBeTruthy();
    expect(svgBox).toBeTruthy();
    expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
    expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
  });

  test("dense cartesian ticks stay readable in gallery cards", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    for (const id of ["area-basic", "area-gradient", "scatter-basic", "scatter-bubble"]) {
      const card = page.locator(`#${id}`);
      await card.scrollIntoViewIfNeeded();
      const ticks = card.locator("[data-kamod-chart-x-axis] text");
      const count = await ticks.count();
      expect(count).toBeGreaterThan(1);
      await expect(ticks.first()).toBeVisible();
      await expect(ticks.last()).toBeVisible();
      const boxes = [];
      for (let index = 0; index < count; index += 1) {
        const box = await ticks.nth(index).boundingBox();
        expect(box).toBeTruthy();
        boxes.push(box!);
      }
      for (let index = 1; index < boxes.length; index += 1) {
        expect(boxes[index]!.x).toBeGreaterThanOrEqual(
          boxes[index - 1]!.x + boxes[index - 1]!.width - 1,
        );
      }
    }
  });

  test("formatted bar labels stay compact and unclipped", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#bar-value-labels");
    await card.scrollIntoViewIfNeeded();
    const labels = card.locator("[data-kamod-chart-value-label]");
    await expect(labels).toHaveCount(7);
    const boxes = [];
    for (let index = 0; index < 7; index += 1) {
      const box = await labels.nth(index).boundingBox();
      expect(box).toBeTruthy();
      boxes.push(box!);
    }
    for (let index = 1; index < boxes.length; index += 1) {
      const previous = boxes[index - 1]!;
      const current = boxes[index]!;
      const overlap =
        current.x < previous.x + previous.width - 1 &&
        previous.x < current.x + current.width - 1 &&
        current.y < previous.y + previous.height - 1 &&
        previous.y < current.y + current.height - 1;
      expect(overlap).toBe(false);
    }
  });

  test("MTD window label stays readable above the bars", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    const card = page.locator("#bar-carrier-mtd");
    await card.scrollIntoViewIfNeeded();
    await expect(card.getByText("MTD window")).toBeVisible();
    const label = await card.getByText("MTD window").boundingBox();
    const cardBox = await card.boundingBox();
    expect(label).toBeTruthy();
    expect(cardBox).toBeTruthy();
    expect(label!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
    expect(label!.x + label!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
  });

  test("waterfall and sankey fill their gallery cards", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);

    for (const id of ["waterfall-revenue", "sankey-flow"]) {
      const card = page.locator(`#${id}`);
      await card.scrollIntoViewIfNeeded();
      const svg = card.locator("svg").first();
      await expect(svg).toBeVisible();
      const cardBox = await card.boundingBox();
      const svgBox = await svg.boundingBox();
      expect(cardBox).toBeTruthy();
      expect(svgBox).toBeTruthy();
      expect(svgBox!.height).toBeGreaterThan(160);
      expect(svgBox!.width).toBeLessThanOrEqual(cardBox!.width + 1);
      expect(svgBox!.x).toBeGreaterThanOrEqual(cardBox!.x - 1);
      expect(svgBox!.x + svgBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
    }

    await expect(page.locator("#waterfall-revenue [data-kamod-waterfall-value]").nth(1)).toHaveText(
      "+30",
    );
    await expect(page.locator("#sankey-flow [data-kamod-sankey-label]").first()).toHaveText("A");
  });

  test("carrier capacity shows the utilization KPI", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openGallery(page);
    const card = page.locator("#pie-carrier");
    await card.scrollIntoViewIfNeeded();
    await expect(card.getByText("79%")).toBeVisible();
  });

  test("gallery stays usable at 360px", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openGallery(page);
    await expect(page.locator("[data-gallery-id]").first()).toBeVisible();
    await page.getByRole("button", { name: "Donut", exact: true }).click();
    await expect(page.locator('[data-gallery-kind="donut"]').first()).toBeVisible();
    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
    );
    expect(fits).toBe(true);
  });
});
