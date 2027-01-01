import { expect, test } from "@playwright/test";

test("csv import maps journalism rows, snapshots, and shows replacement diffs", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.goto("/?page=csv-import");
  const root = page.locator("[data-csv-import='fixture-import']");
  await expect(root.locator("[data-fictional-note]")).toHaveText(
    "Fiktive Testdaten · drei Kantone",
  );
  await root.locator("[data-csv-confirm-mapping]").click();
  await expect(root.locator("[data-csv-quality]")).toContainText("2024 100");
  await expect(root.locator("[data-csv-quality]")).toContainText("2025 Lücke");
  await expect(root.locator("[data-csv-quality]")).toContainText("2026 160");
  await root.locator("[data-csv-snapshot]").click();
  await expect(root.locator("[data-csv-snapshot-rows]")).toContainText('"points":null');
  await expect(root.locator("[data-csv-snapshot-rows]")).toContainText('"canton":"TI","points":0');

  await root.locator("[data-csv-paste]").fill(`year,canton,points
2024,ZH,60
2024,BE,40
2024,TI,0
2025,ZH,75
2025,BE,
2025,TI,5
2026,ZH,
2026,BE,60`);
  await root.locator("[data-csv-confirm-mapping]").click();
  await expect(root.locator("[data-csv-diff-deleted]")).toContainText("TI 2026");
  await expect(root.locator("[data-csv-diff-changed]")).toContainText("ZH 2026 90 → Lücke");
  await expect(root.locator("[data-csv-diff-gaps]")).toContainText("ZH 2026");
  await root.locator("[data-csv-snapshot]").click();
  await expect(root.locator("[data-csv-snapshot-meta]")).toContainText("Revision 1");
  await root.locator("[data-csv-confirm-replace]").check();
  await root.locator("[data-csv-snapshot]").click();
  await expect(root.locator("[data-csv-snapshot-meta]")).toContainText("Revision 2");
});

test("csv import reports an unexpected canton with line and column", async ({ page }) => {
  await page.goto("/?page=csv-import");
  const root = page.locator("[data-csv-import='fixture-import']");
  await root.locator("[data-csv-paste]").fill("year,canton,points\n2024,XX,1");
  await root.locator("[data-csv-confirm-mapping]").click();
  await expect(root.locator("[data-csv-issues]")).toContainText("Zeile 2, Spalte 2");
  await expect(root.locator("[data-csv-issues]")).toContainText("XX");
});
