import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "./testing-library";
import { EditorialEditorPanel } from "../src/editorial-editor/editorial-editor";
import {
  DEFAULT_EDITOR_FIELDS,
  buildEditorialDraft,
  datasetRefForSnapshot,
  editorFingerprint,
  rankingFromSnapshot,
  reopenEditorialBundle,
  reviewEditorialDraft,
  serializeEditorialConfig,
  serializeReleasedSnapshot,
  validateEditorFields,
} from "../src/editorial-editor/editorial-editor-model";
import { createCsvSnapshot, mapJournalismCsv } from "../src/csv-import/csv-import";
import { parseEditorialSpec } from "../src/editorial/spec-validate";
import { EditorialChartRenderer } from "../src/editorial/spec-renderer";
import editorialV1 from "./fixtures/editorial.v1.json";
import rows from "./fixtures/journalism-rows.json";

const csv = readFileSync(resolve(import.meta.dirname, "fixtures/journalism-rows.csv"), "utf8");
const options = {
  delimiter: "," as const,
  decimal: "." as const,
  thousands: "none" as const,
  dateFormat: "YYYY" as const,
};
const mapping = { year: "year", canton: "canton", points: "points" };

const snapshotFromCsv = (
  text = csv,
  previous = null as ReturnType<typeof createCsvSnapshot> | null,
) => {
  const mapped = mapJournalismCsv(text, mapping, options);
  expect(mapped.issues).toEqual([]);
  return createCsvSnapshot({
    rows: mapped.rows,
    draftColumns: ["year", "canton", "points"],
    mapping,
    sourceLabel: "Fiktive Kantonsmeldungen",
    standDate: "2026-12-31",
    importedAt: "2027-01-01T00:00:00.000Z",
    previous,
  });
};

describe("editorial editor", () => {
  it("validates controlled fields and keeps EditorialSpec as the only chart schema", () => {
    expect(validateEditorFields({ ...DEFAULT_EDITOR_FIELDS, title: "" })).toEqual([
      { field: "title", message: "Titel fehlt." },
    ]);
    expect(
      validateEditorFields({ ...DEFAULT_EDITOR_FIELDS, sourceHref: "javascript:alert(1)" })[0]
        ?.field,
    ).toBe("sourceHref");

    const snapshot = snapshotFromCsv();
    const specInput = buildEditorialDraft(
      editorialV1,
      DEFAULT_EDITOR_FIELDS,
      datasetRefForSnapshot(snapshot),
      "draft",
    );
    const parsed = parseEditorialSpec(specInput);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) {
      return;
    }
    expect(parsed.spec.chart.version).toBe(1);
    expect(parsed.spec.callouts?.[0]?.text).toBe("2025 fehlt eine Meldung");
    const reviewed = reviewEditorialDraft({
      fields: DEFAULT_EDITOR_FIELDS,
      specInput,
      rows: snapshot.rows,
    });
    expect(reviewed.ok).toBe(true);
    expect(rankingFromSnapshot(snapshot.rows).map((row) => [row.key, row.value])).toEqual([
      ["ZH", 90],
      ["BE", 60],
      ["TI", 10],
    ]);
  });

  it("invalidates a review when the dataset changes and roundtrips config plus snapshot", () => {
    const first = snapshotFromCsv();
    const fields = {
      ...DEFAULT_EDITOR_FIELDS,
      title: "Ladeinfrastruktur nach Import",
      correction: "Bern 2025 nachgetragen, bleibt Lücke.",
    };
    const fingerprint = editorFingerprint(fields, first);
    const changedCsv = csv.replace("2026,ZH,90", "2026,ZH,91");
    const second = snapshotFromCsv(changedCsv, first);
    expect(editorFingerprint(fields, second)).not.toBe(fingerprint);

    const published = buildEditorialDraft(
      editorialV1,
      fields,
      datasetRefForSnapshot(first),
      "publication",
    );
    const reviewed = reviewEditorialDraft({
      fields,
      specInput: published,
      rows: first.rows,
    });
    expect(reviewed.ok).toBe(true);
    if (!reviewed.ok) {
      return;
    }
    const config = {
      version: 1 as const,
      kind: "kamod-editorial-config" as const,
      datasetRef: datasetRefForSnapshot(first),
      spec: reviewed.spec,
    };
    const opened = reopenEditorialBundle(
      JSON.parse(serializeEditorialConfig(config)) as unknown,
      JSON.parse(serializeReleasedSnapshot(first)) as unknown,
    );
    expect(opened.ok).toBe(true);
    if (!opened.ok) {
      return;
    }
    expect(opened.fields).toEqual(fields);
    expect(opened.snapshot.rows).toEqual(rows);
    expect(
      opened.snapshot.rows.find((row) => row.canton === "TI" && row.year === 2024)?.points,
    ).toBe(0);
    expect(
      opened.snapshot.rows.find((row) => row.canton === "BE" && row.year === 2025)?.points,
    ).toBeNull();
    expect(opened.config.spec.meta.correction).toBe("Bern 2025 nachgetragen, bleibt Lücke.");
    expect(opened.config.spec.callouts).toEqual(reviewed.spec.callouts);
    expect(opened.config.datasetRef).toBe(datasetRefForSnapshot(first));
  });

  it("renders SSR, shows field errors, and marks a stale review invalid", () => {
    const html = renderToString(
      <EditorialEditorPanel instanceId="ssr" baseSpec={editorialV1} sampleCsv={csv} />,
    );
    expect(html).toContain("Lokaler Redaktionseditor");
    expect(html).toContain("Fiktive Testdaten");

    const { container } = render(
      <EditorialEditorPanel instanceId="ui" baseSpec={editorialV1} sampleCsv={csv} />,
    );
    const title = container.querySelector("[data-editor-input='title']") as HTMLInputElement;
    fireEvent.input(title, { target: { value: "" } });
    expect(container.querySelector("[data-editor-field-error='title']")?.textContent).toBe(
      "Titel fehlt.",
    );
    fireEvent.input(title, { target: { value: DEFAULT_EDITOR_FIELDS.title } });

    fireEvent.click(container.querySelector("[data-editor-confirm-mapping]")!);
    fireEvent.click(container.querySelector("[data-editor-snapshot]")!);
    expect(container.querySelector("[data-editor-preview]")).not.toBeNull();
    expect(container.querySelector("[data-editor-ranking]")?.textContent).toContain("Zürich");
    expect(container.querySelector("[data-editor-timeseries]")?.textContent).toContain(
      "2025 fehlt eine Meldung",
    );

    fireEvent.click(container.querySelector("[data-editor-preview-width='320']")!);
    expect(
      container.querySelector("[data-editor-preview]")?.getAttribute("data-preview-width"),
    ).toBe("320");

    fireEvent.click(container.querySelector("[data-editor-review]")!);
    expect(container.querySelector("[data-editor-review-status]")?.textContent).toBe(
      "Prüfung gültig.",
    );
    fireEvent.click(container.querySelector("[data-editor-release]")!);
    expect(container.querySelector("[data-editor-released]")?.textContent).toContain(
      "Freigabefähig",
    );
    fireEvent.click(container.querySelector("[data-editor-export]")!);
    const configExport = (
      container.querySelector("[data-editor-config-export]") as HTMLTextAreaElement
    ).value;
    const snapshotExport = (
      container.querySelector("[data-editor-snapshot-export]") as HTMLTextAreaElement
    ).value;
    expect(configExport).toContain("kamod-editorial-config");
    expect(snapshotExport).toContain('"points": null');
    expect(snapshotExport).toContain('"points": 0');

    fireEvent.input(container.querySelector("[data-editor-csv]")!, {
      target: { value: csv.replace("2026,TI,10", "2026,TI,11") },
    });
    fireEvent.click(container.querySelector("[data-editor-confirm-mapping]")!);
    fireEvent.click(container.querySelector("[data-editor-confirm-replace]")!);
    fireEvent.click(container.querySelector("[data-editor-snapshot]")!);
    expect(container.querySelector("[data-editor-review-status]")?.textContent).toContain(
      "Prüfung ungültig",
    );

    fireEvent.input(container.querySelector("[data-editor-config-export]")!, {
      target: { value: configExport },
    });
    fireEvent.input(container.querySelector("[data-editor-snapshot-export]")!, {
      target: { value: snapshotExport },
    });
    fireEvent.click(container.querySelector("[data-editor-reopen]")!);
    expect(container.querySelector("[data-editor-reopen-status]")?.textContent).toContain(
      "erneut geladen",
    );
    expect((container.querySelector("[data-editor-input='title']") as HTMLInputElement).value).toBe(
      DEFAULT_EDITOR_FIELDS.title,
    );
    expect(container.querySelector("[data-editor-dataset-ref]")?.textContent).toContain(
      "Revision 1",
    );

    const opened = reopenEditorialBundle(
      JSON.parse(configExport) as unknown,
      JSON.parse(snapshotExport) as unknown,
    );
    expect(opened.ok).toBe(true);
    if (opened.ok) {
      const ssr = renderToString(
        <EditorialChartRenderer spec={opened.config.spec} data={opened.snapshot.rows} />,
      );
      expect(ssr).toContain(DEFAULT_EDITOR_FIELDS.title);
      expect(ssr).toContain("2025 fehlt eine Meldung");
    }
    cleanup();
  });
});
