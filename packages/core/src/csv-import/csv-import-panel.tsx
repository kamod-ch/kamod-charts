import { useMemo, useState } from "preact/hooks";
import { LineChart } from "../charts/line-chart";
import {
  createCsvSnapshot,
  diffCsvSnapshots,
  mapJournalismCsv,
  parseCsvDraft,
  previewImportedJournalism,
  serializeSnapshotCsv,
  type CsvColumnMapping,
  type CsvImportOptions,
  type CsvSnapshot,
  type JournalismImportRow,
} from "./csv-import";
import type { CsvDateFormat, CsvDecimalSeparator, CsvThousandsSeparator } from "./csv-values";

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

export interface CsvImportPanelProps {
  instanceId?: string;
  chartSpec: unknown;
  sampleCsv?: string;
}

export function CsvImportPanel({
  instanceId = "csv-import",
  chartSpec,
  sampleCsv = "",
}: CsvImportPanelProps) {
  const [text, setText] = useState(sampleCsv);
  const [options, setOptions] = useState<CsvImportOptions>(DEFAULT_OPTIONS);
  const [mapping, setMapping] = useState<CsvColumnMapping>(DEFAULT_MAPPING);
  const [mappingConfirmed, setMappingConfirmed] = useState(false);
  const [sourceLabel, setSourceLabel] = useState("Fiktive Testdaten · drei Kantone");
  const [standDate, setStandDate] = useState("2026-12-31");
  const [snapshot, setSnapshot] = useState<CsvSnapshot | null>(null);
  const [replaceConfirmed, setReplaceConfirmed] = useState(false);

  const draft = useMemo(() => parseCsvDraft(text, options), [text, options]);
  const mapped = useMemo(
    () => (mappingConfirmed ? mapJournalismCsv(text, mapping, options) : null),
    [mappingConfirmed, text, mapping, options],
  );
  const diff = useMemo(
    () => (mapped && mapped.issues.length === 0 ? diffCsvSnapshots(snapshot, mapped.rows) : null),
    [mapped, snapshot],
  );
  const preview = useMemo(() => {
    if (!mapped || mapped.issues.length > 0) {
      return null;
    }
    return previewImportedJournalism(mapped.rows, chartSpec);
  }, [mapped, chartSpec]);

  const readFile = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    const content = await file.text();
    setText(content);
    setMappingConfirmed(false);
    setReplaceConfirmed(false);
  };

  const confirmSnapshot = () => {
    if (!mapped || mapped.issues.length > 0) {
      return;
    }
    if (snapshot && !replaceConfirmed) {
      return;
    }
    setSnapshot(
      createCsvSnapshot({
        rows: mapped.rows,
        draftColumns: draft.headers,
        mapping,
        sourceLabel,
        standDate,
        importedAt: new Date().toISOString(),
        previous: snapshot,
      }),
    );
    setReplaceConfirmed(false);
  };

  const previewRows =
    preview && preview.ok
      ? preview.completeness.map((row) => ({
          year: Number(row.period),
          total: row.value,
        }))
      : [];

  return (
    <section data-csv-import={instanceId} style={{ maxWidth: "100%" }}>
      <p data-fictional-note="">Fiktive Testdaten · drei Kantone</p>
      <h2>CSV-Import und Datensnapshot</h2>
      <p>
        Datei oder Einfügen bleiben lokal. Es gibt keine Netzwerkanfrage. Leere Zahlen bleiben
        fehlend. 0 bleibt ein Messwert.
      </p>
      <label>
        CSV einfügen
        <textarea
          data-csv-paste=""
          value={text}
          rows={8}
          style={{ display: "block", width: "100%" }}
          onInput={(event) => {
            setText((event.currentTarget as HTMLTextAreaElement).value);
            setMappingConfirmed(false);
            setReplaceConfirmed(false);
          }}
        />
      </label>
      <label>
        Datei
        <input
          data-csv-file=""
          type="file"
          accept=".csv,text/csv,text/plain"
          onChange={(event) => {
            const file = (event.currentTarget as HTMLInputElement).files?.[0];
            void readFile(file);
          }}
        />
      </label>
      <div data-csv-options="">
        <label>
          Trennzeichen
          <select
            data-csv-delimiter=""
            value={options.delimiter}
            onChange={(event) => {
              const delimiter = (event.currentTarget as HTMLSelectElement).value as
                | ","
                | ";"
                | "\t";
              setOptions((current) => ({ ...current, delimiter }));
              setMappingConfirmed(false);
            }}
          >
            <option value=",">Komma</option>
            <option value=";">Semikolon</option>
            <option value={"\t"}>Tab</option>
          </select>
        </label>
        <label>
          Dezimalzeichen
          <select
            data-csv-decimal=""
            value={options.decimal}
            onChange={(event) => {
              const decimal = (event.currentTarget as HTMLSelectElement)
                .value as CsvDecimalSeparator;
              setOptions((current) => ({ ...current, decimal }));
              setMappingConfirmed(false);
            }}
          >
            <option value=".">Punkt</option>
            <option value=",">Komma</option>
          </select>
        </label>
        <label>
          Tausendertrennzeichen
          <select
            data-csv-thousands=""
            value={options.thousands}
            onChange={(event) => {
              const thousands = (event.currentTarget as HTMLSelectElement)
                .value as CsvThousandsSeparator;
              setOptions((current) => ({ ...current, thousands }));
              setMappingConfirmed(false);
            }}
          >
            <option value="none">keins</option>
            <option value="'">Apostroph</option>
            <option value=".">Punkt</option>
            <option value=",">Komma</option>
            <option value=" ">Leerzeichen</option>
          </select>
        </label>
        <label>
          Datumsformat
          <select
            data-csv-date-format=""
            value={options.dateFormat}
            onChange={(event) => {
              const dateFormat = (event.currentTarget as HTMLSelectElement).value as CsvDateFormat;
              setOptions((current) => ({ ...current, dateFormat }));
              setMappingConfirmed(false);
            }}
          >
            <option value="YYYY">YYYY</option>
            <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            <option value="DD.MM.YYYY">DD.MM.YYYY</option>
          </select>
        </label>
      </div>
      <p data-csv-draft-columns="">Entwurfsspalten: {draft.headers.join(", ") || "keine"}</p>
      {draft.issues.length > 0 ? (
        <ul data-csv-issues="">
          {draft.issues.map((issue) => (
            <li key={`${issue.line}-${issue.column}-${issue.code}`}>
              Zeile {issue.line}, Spalte {issue.column}: {issue.message}
            </li>
          ))}
        </ul>
      ) : null}
      <div data-csv-mapping="">
        {(["year", "canton", "points"] as const).map((role) => (
          <label key={role}>
            {role}
            <select
              data-csv-map={role}
              value={mapping[role]}
              onChange={(event) => {
                const value = (event.currentTarget as HTMLSelectElement).value;
                setMapping((current) => ({ ...current, [role]: value }));
                setMappingConfirmed(false);
              }}
            >
              {draft.headers.map((header) => (
                <option key={header} value={header}>
                  {header}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button
          type="button"
          data-csv-confirm-mapping=""
          onClick={() => {
            setMappingConfirmed(true);
            setReplaceConfirmed(false);
          }}
        >
          Mapping bestätigen
        </button>
      </div>
      {mapped && mapped.issues.length > 0 ? (
        <ul data-csv-issues="">
          {mapped.issues.map((issue) => (
            <li key={`${issue.line}-${issue.column}-${issue.code}-${issue.message}`}>
              Zeile {issue.line}, Spalte {issue.column}: {issue.message}
            </li>
          ))}
        </ul>
      ) : null}
      {diff && snapshot ? (
        <div data-csv-diff="">
          <p>Unterschiede zum letzten Snapshot</p>
          <p data-csv-diff-deleted="">
            Gelöscht: {diff.deleted.map((row) => `${row.canton} ${row.year}`).join(", ") || "keine"}
          </p>
          <p data-csv-diff-changed="">
            Geändert:{" "}
            {diff.changed
              .map(
                (entry) =>
                  `${entry.canton} ${entry.year} ${entry.from ?? "Lücke"} → ${entry.to ?? "Lücke"}`,
              )
              .join(", ") || "keine"}
          </p>
          <p data-csv-diff-gaps="">
            Neue Lücken:{" "}
            {diff.newGaps.map((entry) => `${entry.canton} ${entry.year}`).join(", ") || "keine"}
          </p>
          <label>
            <input
              data-csv-confirm-replace=""
              type="checkbox"
              checked={replaceConfirmed}
              onChange={(event) =>
                setReplaceConfirmed((event.currentTarget as HTMLInputElement).checked)
              }
            />
            Ersetzen bestätigen
          </label>
        </div>
      ) : null}
      <label>
        Quellbezeichnung
        <input
          data-csv-source=""
          value={sourceLabel}
          onInput={(event) => setSourceLabel((event.currentTarget as HTMLInputElement).value)}
        />
      </label>
      <label>
        Fachlicher Stichtag
        <input
          data-csv-stand=""
          value={standDate}
          onInput={(event) => setStandDate((event.currentTarget as HTMLInputElement).value)}
        />
      </label>
      <button type="button" data-csv-snapshot="" onClick={confirmSnapshot}>
        Snapshot erzeugen
      </button>
      {preview && preview.ok ? (
        <div data-csv-preview="">
          <p data-csv-quality="">
            {preview.completeness
              .map((row) => `${String(row.period)} ${row.value ?? "Lücke"}`)
              .join(" · ")}
          </p>
          <LineChart
            data={previewRows}
            xKey="year"
            xScale="linear"
            format={{ locale: "de-CH", x: { kind: "year" } }}
            height={220}
            initialWidth={640}
            series={[{ id: "total", key: "total", label: "Alle" }]}
            title="Ladepunkte"
          />
        </div>
      ) : null}
      {snapshot ? (
        <div data-csv-snapshot-view="">
          <p data-csv-released-columns="">
            Freigegebene Spalten: {snapshot.releasedColumns.join(", ")}
          </p>
          <p data-csv-snapshot-meta="">
            {snapshot.sourceLabel} · Stichtag {snapshot.standDate} · Revision {snapshot.revision}
          </p>
          <pre data-csv-snapshot-rows="">{JSON.stringify(snapshot.rows)}</pre>
          <pre data-csv-export="">{serializeSnapshotCsv(snapshot)}</pre>
        </div>
      ) : null}
    </section>
  );
}

export type { JournalismImportRow };
