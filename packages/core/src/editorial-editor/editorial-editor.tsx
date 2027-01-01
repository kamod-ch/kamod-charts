import { useMemo, useState } from "preact/hooks";
import {
  createCsvSnapshot,
  mapJournalismCsv,
  parseCsvDraft,
  type CsvColumnMapping,
  type CsvImportOptions,
  type CsvSnapshot,
} from "../csv-import/csv-import";
import { EditorialChartRenderer } from "../editorial/spec-renderer";
import { VisualTable } from "../editorial/visual-table";
import {
  DEFAULT_EDITOR_FIELDS,
  EDITORIAL_EDITOR_CONFIG_KIND,
  EDITORIAL_EDITOR_FIELD_IDS,
  buildEditorialDraft,
  datasetRefForSnapshot,
  editorFingerprint,
  parseJsonText,
  rankingFromSnapshot,
  reopenEditorialBundle,
  reviewEditorialDraft,
  serializeEditorialConfig,
  serializeReleasedSnapshot,
  validateEditorFields,
  type EditorialEditorConfig,
  type EditorialEditorFieldId,
  type EditorialEditorFields,
  type EditorialFieldIssue,
  type EditorialReview,
} from "./editorial-editor-model";

const DEFAULT_OPTIONS: CsvImportOptions = {
  delimiter: ",",
  decimal: ".",
  thousands: "none",
  dateFormat: "YYYY",
};

const DEFAULT_MAPPING: CsvColumnMapping = {
  year: "year",
  canton: "canton",
  points: "points",
};

const PREVIEW_WIDTHS = [320, 390, 768] as const;
type PreviewWidth = (typeof PREVIEW_WIDTHS)[number];

const FIELD_LABELS: Record<EditorialEditorFieldId, string> = {
  title: "Titel",
  subtitle: "Untertitel",
  unit: "Einheit",
  sourceLabel: "Quelle",
  sourceHref: "Quellenadresse",
  dataStand: "Datenstand",
  correction: "Korrekturhinweis",
  textAlternative: "Textalternative",
};

export interface EditorialEditorPanelProps {
  instanceId?: string;
  baseSpec: unknown;
  sampleCsv?: string;
}

const fieldError = (issues: readonly EditorialFieldIssue[], field: EditorialEditorFieldId) =>
  issues.find((issue) => issue.field === field)?.message;

export function EditorialEditorPanel({
  instanceId = "editorial-editor",
  baseSpec,
  sampleCsv = "",
}: EditorialEditorPanelProps) {
  const [csvText, setCsvText] = useState(sampleCsv);
  const [mappingConfirmed, setMappingConfirmed] = useState(false);
  const [replaceConfirmed, setReplaceConfirmed] = useState(false);
  const [snapshot, setSnapshot] = useState<CsvSnapshot | null>(null);
  const [fields, setFields] = useState<EditorialEditorFields>(DEFAULT_EDITOR_FIELDS);
  const [previewWidth, setPreviewWidth] = useState<PreviewWidth>(768);
  const [review, setReview] = useState<EditorialReview | null>(null);
  const [reviewMessage, setReviewMessage] = useState("");
  const [released, setReleased] = useState<{
    config: EditorialEditorConfig;
    snapshot: CsvSnapshot;
  } | null>(null);
  const [configExport, setConfigExport] = useState("");
  const [snapshotExport, setSnapshotExport] = useState("");
  const [reopenMessage, setReopenMessage] = useState("");

  const draft = useMemo(() => parseCsvDraft(csvText, DEFAULT_OPTIONS), [csvText]);
  const mapped = useMemo(
    () => (mappingConfirmed ? mapJournalismCsv(csvText, DEFAULT_MAPPING, DEFAULT_OPTIONS) : null),
    [csvText, mappingConfirmed],
  );
  const fieldIssues = useMemo(() => validateEditorFields(fields), [fields]);
  const datasetRef = snapshot ? datasetRefForSnapshot(snapshot) : "";
  const specInput = useMemo(
    () =>
      snapshot
        ? buildEditorialDraft(baseSpec, fields, datasetRef, released ? "publication" : "draft")
        : null,
    [baseSpec, datasetRef, fields, released, snapshot],
  );
  const fingerprint = snapshot ? editorFingerprint(fields, snapshot) : "";
  const reviewValid = review != null && review.fingerprint === fingerprint;
  const reviewInvalid = review != null && review.fingerprint !== fingerprint;
  const rankingRows = snapshot ? rankingFromSnapshot(snapshot.rows) : [];

  const patchField = (field: EditorialEditorFieldId, value: string) => {
    setFields((current) => ({ ...current, [field]: value }));
    setReleased(null);
  };

  const createSnapshot = () => {
    if (!mapped || mapped.issues.length > 0) {
      return;
    }
    if (snapshot && !replaceConfirmed) {
      return;
    }
    const next = createCsvSnapshot({
      rows: mapped.rows,
      draftColumns: draft.headers,
      mapping: DEFAULT_MAPPING,
      sourceLabel: fields.sourceLabel,
      standDate: fields.dataStand,
      importedAt: new Date().toISOString(),
      previous: snapshot,
    });
    setSnapshot(next);
    setReplaceConfirmed(false);
    setReleased(null);
    setReviewMessage("");
  };

  const runReview = () => {
    if (!snapshot || !specInput) {
      setReview(null);
      setReviewMessage("Zuerst einen Datensnapshot erzeugen.");
      return;
    }
    const result = reviewEditorialDraft({
      fields,
      specInput,
      rows: snapshot.rows,
    });
    if (!result.ok) {
      setReview(null);
      setReviewMessage(
        result.fieldIssues[0]?.message ??
          result.specIssues[0]?.message ??
          "Prüfung fehlgeschlagen.",
      );
      return;
    }
    setReview({
      fingerprint: editorFingerprint(fields, snapshot),
      checkedAt: new Date().toISOString(),
    });
    setReviewMessage("Prüfung gültig.");
  };

  const releaseSnapshot = () => {
    if (!snapshot || !reviewValid) {
      return;
    }
    const specDraft = buildEditorialDraft(
      baseSpec,
      fields,
      datasetRefForSnapshot(snapshot),
      "publication",
    );
    const reviewed = reviewEditorialDraft({
      fields,
      specInput: specDraft,
      rows: snapshot.rows,
    });
    if (!reviewed.ok) {
      return;
    }
    const config: EditorialEditorConfig = {
      version: 1,
      kind: EDITORIAL_EDITOR_CONFIG_KIND,
      datasetRef: datasetRefForSnapshot(snapshot),
      spec: reviewed.spec,
    };
    setReleased({ config, snapshot });
  };

  const exportReleased = () => {
    if (!released) {
      return;
    }
    setConfigExport(serializeEditorialConfig(released.config));
    setSnapshotExport(serializeReleasedSnapshot(released.snapshot));
  };

  const reopen = () => {
    const configJson = parseJsonText(configExport);
    const snapshotJson = parseJsonText(snapshotExport);
    if (!configJson.ok) {
      setReopenMessage(configJson.message);
      return;
    }
    if (!snapshotJson.ok) {
      setReopenMessage(snapshotJson.message);
      return;
    }
    const opened = reopenEditorialBundle(configJson.value, snapshotJson.value);
    if (!opened.ok) {
      setReopenMessage(opened.message);
      return;
    }
    setFields(opened.fields);
    setSnapshot(opened.snapshot);
    setReleased({ config: opened.config, snapshot: opened.snapshot });
    setReview({
      fingerprint: editorFingerprint(opened.fields, opened.snapshot),
      checkedAt: new Date().toISOString(),
    });
    setReviewMessage("Prüfung gültig.");
    setReopenMessage("Konfiguration und Snapshot erneut geladen.");
    setMappingConfirmed(true);
  };

  return (
    <section data-editorial-editor={instanceId} style={{ maxWidth: "100%" }}>
      <p data-fictional-note="">Fiktive Testdaten · drei Kantone</p>
      <h2>Lokaler Redaktionseditor</h2>
      <p>
        Entwurf, Prüfung und freigabefähiger Snapshot bleiben lokal. Es gibt keine Zugangsdaten,
        kein externes Publishing und keine automatische Freigabe.
      </p>

      <fieldset data-editor-import="">
        <legend>Import</legend>
        <label>
          CSV einfügen
          <textarea
            data-editor-csv=""
            value={csvText}
            rows={8}
            style={{ display: "block", width: "100%" }}
            onInput={(event) => {
              setCsvText((event.currentTarget as HTMLTextAreaElement).value);
              setMappingConfirmed(false);
              setReplaceConfirmed(false);
            }}
          />
        </label>
        <label>
          Datei
          <input
            data-editor-file=""
            type="file"
            accept=".csv,text/csv,text/plain"
            onChange={(event) => {
              const file = (event.currentTarget as HTMLInputElement).files?.[0];
              if (!file) {
                return;
              }
              void file.text().then((content) => {
                setCsvText(content);
                setMappingConfirmed(false);
                setReplaceConfirmed(false);
              });
            }}
          />
        </label>
        <button
          type="button"
          data-editor-confirm-mapping=""
          onClick={() => {
            setMappingConfirmed(true);
            setReplaceConfirmed(false);
          }}
        >
          Mapping bestätigen
        </button>
        {mapped && mapped.issues.length > 0 ? (
          <ul data-editor-import-issues="">
            {mapped.issues.map((issue) => (
              <li key={`${issue.line}-${issue.column}-${issue.code}`}>
                Zeile {issue.line}, Spalte {issue.column}: {issue.message}
              </li>
            ))}
          </ul>
        ) : null}
        {snapshot ? (
          <label>
            <input
              data-editor-confirm-replace=""
              type="checkbox"
              checked={replaceConfirmed}
              onChange={(event) =>
                setReplaceConfirmed((event.currentTarget as HTMLInputElement).checked)
              }
            />
            Ersetzen bestätigen
          </label>
        ) : null}
        <button type="button" data-editor-snapshot="" onClick={createSnapshot}>
          Snapshot erzeugen
        </button>
        {snapshot ? (
          <p data-editor-dataset-ref="">
            Datensatz {datasetRef} · Revision {snapshot.revision}
          </p>
        ) : null}
      </fieldset>

      <fieldset data-editor-fields="">
        <legend>Redaktionelle Felder</legend>
        {EDITORIAL_EDITOR_FIELD_IDS.map((field) => {
          const error = fieldError(fieldIssues, field);
          const multiline = field === "textAlternative" || field === "correction";
          return (
            <label key={field} data-editor-field={field}>
              {FIELD_LABELS[field]}
              {multiline ? (
                <textarea
                  data-editor-input={field}
                  value={fields[field]}
                  rows={field === "textAlternative" ? 3 : 2}
                  aria-invalid={error ? "true" : "false"}
                  style={{ display: "block", width: "100%" }}
                  onInput={(event) =>
                    patchField(field, (event.currentTarget as HTMLTextAreaElement).value)
                  }
                />
              ) : (
                <input
                  data-editor-input={field}
                  value={fields[field]}
                  aria-invalid={error ? "true" : "false"}
                  style={{ display: "block", width: "100%" }}
                  onInput={(event) =>
                    patchField(field, (event.currentTarget as HTMLInputElement).value)
                  }
                />
              )}
              {error ? (
                <span data-editor-field-error={field} role="alert">
                  {error}
                </span>
              ) : null}
            </label>
          );
        })}
      </fieldset>

      <div data-editor-preview-controls="">
        {PREVIEW_WIDTHS.map((width) => (
          <button
            key={width}
            type="button"
            data-editor-preview-width={width}
            aria-pressed={previewWidth === width ? "true" : "false"}
            onClick={() => setPreviewWidth(width)}
          >
            {width} px
          </button>
        ))}
      </div>

      {snapshot && specInput ? (
        <div
          data-editor-preview=""
          data-preview-width={previewWidth}
          style={{ width: previewWidth, maxWidth: "100%", overflow: "auto" }}
        >
          <div data-editor-timeseries="">
            <EditorialChartRenderer
              spec={specInput}
              data={snapshot.rows}
              id={`${instanceId}-series`}
            />
          </div>
          <div data-editor-ranking="">
            <VisualTable
              rows={rankingRows}
              caption="Rangliste 2026"
              valueHeader={fields.unit || "Wert"}
              defaultSort="desc"
            />
          </div>
        </div>
      ) : (
        <p data-editor-preview-empty="">Nach dem Snapshot erscheint die Vorschau.</p>
      )}

      <div data-editor-workflow="">
        <button type="button" data-editor-review="" onClick={runReview}>
          Prüfen
        </button>
        <p data-editor-review-status="">
          {reviewInvalid
            ? "Prüfung ungültig, weil sich Datensatz oder Felder geändert haben."
            : reviewValid
              ? "Prüfung gültig."
              : reviewMessage || "Noch nicht geprüft."}
        </p>
        <button
          type="button"
          data-editor-release=""
          disabled={!reviewValid}
          onClick={releaseSnapshot}
        >
          Freigabefähigen Snapshot erzeugen
        </button>
        {released ? (
          <p data-editor-released="">
            Freigabefähig · {released.config.datasetRef} · Status {released.config.spec.meta.status}
          </p>
        ) : null}
        <button type="button" data-editor-export="" disabled={!released} onClick={exportReleased}>
          Testexport
        </button>
        <label>
          Konfiguration
          <textarea
            data-editor-config-export=""
            value={configExport}
            rows={8}
            style={{ display: "block", width: "100%" }}
            onInput={(event) => setConfigExport((event.currentTarget as HTMLTextAreaElement).value)}
          />
        </label>
        <label>
          Freigegebener Snapshot
          <textarea
            data-editor-snapshot-export=""
            value={snapshotExport}
            rows={8}
            style={{ display: "block", width: "100%" }}
            onInput={(event) =>
              setSnapshotExport((event.currentTarget as HTMLTextAreaElement).value)
            }
          />
        </label>
        <button type="button" data-editor-reopen="" onClick={reopen}>
          Erneut öffnen
        </button>
        {reopenMessage ? <p data-editor-reopen-status="">{reopenMessage}</p> : null}
      </div>
    </section>
  );
}
