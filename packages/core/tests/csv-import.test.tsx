import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "./testing-library";
import { CsvImportPanel } from "../src/csv-import/csv-import-panel";
import {
  createCsvSnapshot,
  diffCsvSnapshots,
  mapJournalismCsv,
  parseCsvDraft,
  previewImportedJournalism,
  serializeSnapshotCsv,
} from "../src/csv-import/csv-import";
import { parseCsvTable } from "../src/csv-import/csv-parse";
import { parseImportDate, parseImportNumber } from "../src/csv-import/csv-values";
import chartV1 from "./fixtures/chart.v1.json";
import rows from "./fixtures/journalism-rows.json";

const csv = readFileSync(resolve(import.meta.dirname, "fixtures/journalism-rows.csv"), "utf8");
const options = {
  delimiter: "," as const,
  decimal: "." as const,
  thousands: "none" as const,
  dateFormat: "YYYY" as const,
};
const mapping = { year: "year", canton: "canton", points: "points" };

describe("csv import", () => {
  it("turns journalism rows.csv into the same typed rows as rows.json", () => {
    const mapped = mapJournalismCsv(csv, mapping, options);
    expect(mapped.issues).toEqual([]);
    expect(mapped.rows).toEqual(rows);
    expect(mapped.rows.find((row) => row.canton === "TI" && row.year === 2024)?.points).toBe(0);
    expect(mapped.rows.find((row) => row.canton === "BE" && row.year === 2025)?.points).toBeNull();
  });

  it("keeps export and reimport meaning, including BOM, quotes, and embedded newlines", () => {
    const mapped = mapJournalismCsv(`\uFEFF${csv}`, mapping, options);
    const snapshot = createCsvSnapshot({
      rows: mapped.rows,
      draftColumns: ["year", "canton", "points"],
      mapping,
      sourceLabel: "Fiktive Testdaten",
      standDate: "2026-12-31",
      importedAt: "2027-01-01T00:00:00.000Z",
    });
    const exported = serializeSnapshotCsv(snapshot);
    const again = mapJournalismCsv(exported, mapping, options);
    expect(again.rows).toEqual(rows);

    const quoted = parseCsvTable(
      'year,canton,note\n2024,ZH,"Bern, missing"\n2025,BE,"line\nbreak"',
      ",",
    );
    expect(quoted.issues).toEqual([]);
    expect(quoted.records[1]?.cells[2]?.value).toBe("Bern, missing");
    expect(quoted.records[2]?.cells[2]?.value).toBe("line\nbreak");
  });

  it("parses Swiss thousands and explicit dates, and rejects ambiguous numbers", () => {
    expect(parseImportNumber("1'234,5", { decimal: ",", thousands: "'" })).toEqual({
      ok: true,
      value: 1234.5,
    });
    expect(parseImportNumber("", { decimal: ".", thousands: "none" })).toEqual({
      ok: true,
      value: null,
    });
    expect(parseImportNumber("1,234", { decimal: ".", thousands: "none" }).ok).toBe(false);
    expect(parseImportDate("31.12.2026", "DD.MM.YYYY")).toEqual({
      ok: true,
      value: "2026-12-31",
    });
    expect(parseImportDate("2026-12-31", "YYYY").ok).toBe(false);
  });

  it("reports duplicate headers, duplicate keys, and unexpected codes with line and column", () => {
    const duplicateHeader = parseCsvDraft("year,canton,canton\n2024,ZH,60", options);
    expect(duplicateHeader.issues[0]).toMatchObject({
      line: 1,
      column: 3,
      code: "duplicate-header",
    });

    const duplicateKey = mapJournalismCsv(
      "year,canton,points\n2024,ZH,60\n2024,ZH,61",
      mapping,
      options,
    );
    expect(
      duplicateKey.issues.some((issue) => issue.code === "duplicate-key" && issue.line === 3),
    ).toBe(true);

    const unexpected = mapJournalismCsv("year,canton,points\n2024,XX,1", mapping, options);
    expect(unexpected.issues[0]).toMatchObject({
      line: 2,
      column: 2,
      code: "unexpected-code",
    });
  });

  it("diffs deleted rows, changed values, and new gaps, then previews with v1 completeness", () => {
    const first = mapJournalismCsv(csv, mapping, options);
    const snapshot = createCsvSnapshot({
      rows: first.rows,
      draftColumns: ["year", "canton", "points"],
      mapping,
      sourceLabel: "Fiktive Testdaten",
      standDate: "2026-12-31",
      importedAt: "2027-01-01T00:00:00.000Z",
    });
    const next = first.rows
      .filter((row) => !(row.canton === "TI" && row.year === 2026))
      .map((row) => (row.canton === "ZH" && row.year === 2026 ? { ...row, points: null } : row));
    const diff = diffCsvSnapshots(snapshot, next);
    expect(diff.deleted).toEqual([{ year: 2026, canton: "TI", points: 10 }]);
    expect(diff.changed).toEqual([
      { canton: "ZH", year: 2026, field: "points", from: 90, to: null },
    ]);
    expect(diff.newGaps).toEqual([{ canton: "ZH", year: 2026 }]);

    const preview = previewImportedJournalism(first.rows, chartV1);
    expect(preview.ok).toBe(true);
    if (preview.ok) {
      expect(preview.completeness.map((row) => row.value)).toEqual([100, null, 160]);
    }
  });

  it("renders the import panel during SSR and confirms mapping from paste", () => {
    const html = renderToString(
      <CsvImportPanel instanceId="ssr" chartSpec={chartV1} sampleCsv={csv} />,
    );
    expect(html).toContain("Fiktive Testdaten");
    expect(html).toContain("CSV-Import");

    const { container } = render(
      <CsvImportPanel instanceId="ui" chartSpec={chartV1} sampleCsv={csv} />,
    );
    fireEvent.click(container.querySelector("[data-csv-confirm-mapping]")!);
    expect(container.querySelector("[data-csv-quality]")?.textContent).toContain("2025 Lücke");
    fireEvent.click(container.querySelector("[data-csv-snapshot]")!);
    expect(container.querySelector("[data-csv-snapshot-rows]")?.textContent).toContain(
      '"points":null',
    );
    expect(container.querySelector("[data-csv-snapshot-rows]")?.textContent).toContain(
      '"points":0',
    );
    cleanup();
  });
});
