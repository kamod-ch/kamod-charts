import { expect, test } from "@playwright/test";

test("editorial editor reviews, invalidates, exports, and reopens the journalism snapshot", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.goto("/?page=editorial-editor");
  const root = page.locator("[data-editorial-editor='fixture-editor']");
  await expect(root.locator("[data-fictional-note]")).toHaveText(
    "Fiktive Testdaten · drei Kantone",
  );

  await root.locator("[data-editor-input='title']").fill("");
  await expect(root.locator("[data-editor-field-error='title']")).toHaveText("Titel fehlt.");
  await root
    .locator("[data-editor-input='title']")
    .fill("Wie entwickelt sich die Ladeinfrastruktur?");

  await root.locator("[data-editor-confirm-mapping]").click();
  await root.locator("[data-editor-snapshot]").click();
  await expect(root.locator("[data-editor-preview]")).toBeVisible();
  await expect(root.locator("[data-editor-ranking]")).toContainText("Zürich");
  await expect(root.locator("[data-editor-timeseries]")).toContainText("2025 fehlt eine Meldung");

  await root.locator("[data-editor-preview-width='320']").click();
  await expect(root.locator("[data-editor-preview]")).toHaveAttribute("data-preview-width", "320");
  await root.locator("[data-editor-preview-width='390']").click();
  await expect(root.locator("[data-editor-preview]")).toHaveAttribute("data-preview-width", "390");
  await root.locator("[data-editor-preview-width='768']").click();
  await expect(root.locator("[data-editor-preview]")).toHaveAttribute("data-preview-width", "768");

  await root.locator("[data-editor-review]").click();
  await expect(root.locator("[data-editor-review-status]")).toHaveText("Prüfung gültig.");
  await root.locator("[data-editor-release]").click();
  await expect(root.locator("[data-editor-released]")).toContainText("Freigabefähig");
  await root.locator("[data-editor-export]").click();
  await expect(root.locator("[data-editor-config-export]")).toHaveValue(/kamod-editorial-config/);
  await expect(root.locator("[data-editor-snapshot-export]")).toHaveValue(/"points": null/);
  await expect(root.locator("[data-editor-snapshot-export]")).toHaveValue(/"points": 0/);

  const config = await root.locator("[data-editor-config-export]").inputValue();
  const snapshot = await root.locator("[data-editor-snapshot-export]").inputValue();

  await root.locator("[data-editor-csv]").fill(`year,canton,points
2024,ZH,60
2024,BE,40
2024,TI,0
2025,ZH,75
2025,BE,
2025,TI,5
2026,ZH,91
2026,BE,60
2026,TI,10`);
  await root.locator("[data-editor-confirm-mapping]").click();
  await root.locator("[data-editor-confirm-replace]").check();
  await root.locator("[data-editor-snapshot]").click();
  await expect(root.locator("[data-editor-review-status]")).toContainText("Prüfung ungültig");

  await root.locator("[data-editor-config-export]").fill(config);
  await root.locator("[data-editor-snapshot-export]").fill(snapshot);
  await root.locator("[data-editor-reopen]").click();
  await expect(root.locator("[data-editor-reopen-status]")).toContainText("erneut geladen");
  await expect(root.locator("[data-editor-input='title']")).toHaveValue(
    "Wie entwickelt sich die Ladeinfrastruktur?",
  );
  await expect(root.locator("[data-editor-dataset-ref]")).toContainText("Revision 1");
  await expect(root.locator("[data-editor-ranking]")).toContainText("90");
});
