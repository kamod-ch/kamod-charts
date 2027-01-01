import { evaluateChartCompleteness } from "../data/completeness";
import { serializeChartDataCsv } from "../export/csv";
import { parseChartSpec } from "../spec/validate";
import { prepareChartSpecData } from "../spec/prepare";
import { parseCsvTable, type CsvParseIssue } from "./csv-parse";
import {
  parseImportDate,
  parseImportNumber,
  type CsvDateFormat,
  type CsvDecimalSeparator,
  type CsvThousandsSeparator,
} from "./csv-values";

export const JOURNALISM_CANTON_CODES = ["ZH", "BE", "TI"] as const;

export interface CsvImportOptions {
  readonly delimiter: "," | ";" | "\t";
  readonly decimal: CsvDecimalSeparator;
  readonly thousands: CsvThousandsSeparator;
  readonly dateFormat: CsvDateFormat;
  readonly expectedCodes?: readonly string[];
}

export interface CsvColumnMapping {
  readonly year: string;
  readonly canton: string;
  readonly points: string;
}

export interface JournalismImportRow {
  readonly year: number;
  readonly canton: string;
  readonly points: number | null;
}

export interface CsvDraftColumn {
  readonly header: string;
  readonly index: number;
}

export interface CsvSnapshotColumn {
  readonly id: string;
  readonly header: string;
  readonly unit: string | null;
  readonly role: "year" | "canton" | "points" | "unused";
}

export interface CsvSnapshot {
  readonly version: 1;
  readonly revision: number;
  readonly sourceLabel: string;
  readonly standDate: string;
  readonly importedAt: string;
  readonly columns: readonly CsvSnapshotColumn[];
  readonly draftColumns: readonly string[];
  readonly releasedColumns: readonly string[];
  readonly rows: readonly JournalismImportRow[];
}

export interface CsvSnapshotDiff {
  readonly deleted: readonly JournalismImportRow[];
  readonly changed: readonly {
    readonly canton: string;
    readonly year: number;
    readonly field: "points";
    readonly from: number | null;
    readonly to: number | null;
  }[];
  readonly newGaps: readonly { readonly canton: string; readonly year: number }[];
}

export interface CsvDraft {
  readonly headers: readonly string[];
  readonly draftColumns: readonly CsvDraftColumn[];
  readonly records: readonly (readonly string[])[];
  readonly issues: readonly CsvParseIssue[];
}

export interface CsvMappedImport {
  readonly rows: readonly JournalismImportRow[];
  readonly issues: readonly CsvParseIssue[];
}

const rowKey = (row: JournalismImportRow) => `${row.canton}|${row.year}`;

export const parseCsvDraft = (text: string, options: CsvImportOptions): CsvDraft => {
  const table = parseCsvTable(text, options.delimiter);
  const issues = [...table.issues];
  const headerRecord = table.records[0];
  if (!headerRecord) {
    return {
      headers: [],
      draftColumns: [],
      records: [],
      issues: [...issues, { line: 1, column: 1, code: "header", message: "CSV header is missing" }],
    };
  }

  const headers = headerRecord.cells.map((cell) => cell.value.trim());
  const seen = new Map<string, number>();
  headers.forEach((header, index) => {
    const column = index + 1;
    if (header === "") {
      issues.push({
        line: headerRecord.line,
        column,
        code: "header",
        message: "Empty header",
      });
      return;
    }
    const previous = seen.get(header);
    if (previous != null) {
      issues.push({
        line: headerRecord.line,
        column,
        code: "duplicate-header",
        message: `Duplicate header "${header}"`,
      });
    } else {
      seen.set(header, column);
    }
  });

  return {
    headers,
    draftColumns: headers.map((header, index) => ({ header, index })),
    records: table.records.slice(1).map((record) => record.cells.map((cell) => cell.value)),
    issues,
  };
};

export const mapJournalismCsv = (
  text: string,
  mapping: CsvColumnMapping,
  options: CsvImportOptions,
): CsvMappedImport => {
  const table = parseCsvTable(text, options.delimiter);
  const draft = parseCsvDraft(text, options);
  const issues = [...draft.issues];
  const headerRecord = table.records[0];
  if (!headerRecord || draft.issues.some((issue) => issue.code === "duplicate-header")) {
    return { rows: [], issues };
  }

  const indexOf = (header: string) => draft.headers.indexOf(header);
  const yearIndex = indexOf(mapping.year);
  const cantonIndex = indexOf(mapping.canton);
  const pointsIndex = indexOf(mapping.points);
  if (yearIndex < 0 || cantonIndex < 0 || pointsIndex < 0) {
    issues.push({
      line: 1,
      column: 1,
      code: "mapping",
      message: "Mapped columns must exist in the draft header",
    });
    return { rows: [], issues };
  }

  const expected = new Set(options.expectedCodes ?? JOURNALISM_CANTON_CODES);
  const seenKeys = new Map<string, number>();
  const rows: JournalismImportRow[] = [];

  table.records.slice(1).forEach((record) => {
    const yearCell = record.cells[yearIndex];
    const cantonCell = record.cells[cantonIndex];
    const pointsCell = record.cells[pointsIndex];
    if (!yearCell || !cantonCell || !pointsCell) {
      issues.push({
        line: record.line,
        column: 1,
        code: "row",
        message: "Row is missing a mapped column",
      });
      return;
    }

    const year = parseImportDate(yearCell.value, options.dateFormat);
    if (!year.ok || typeof year.value !== "number") {
      issues.push({
        line: yearCell.line,
        column: yearCell.column,
        code: year.ok ? "invalid" : year.code,
        message: year.ok ? `Year must use ${options.dateFormat}` : year.message,
      });
    }

    const canton = cantonCell.value.trim();
    if (!expected.has(canton)) {
      issues.push({
        line: cantonCell.line,
        column: cantonCell.column,
        code: "unexpected-code",
        message: `Unexpected canton code "${canton}"`,
      });
    }

    const points = parseImportNumber(pointsCell.value, options);
    if (!points.ok) {
      issues.push({
        line: pointsCell.line,
        column: pointsCell.column,
        code: points.code,
        message: points.message,
      });
    }

    if (!year.ok || typeof year.value !== "number" || !points.ok || !expected.has(canton)) {
      return;
    }

    const row = { year: year.value, canton, points: points.value };
    const key = rowKey(row);
    const previous = seenKeys.get(key);
    if (previous != null) {
      issues.push({
        line: record.line,
        column: cantonCell.column,
        code: "duplicate-key",
        message: `Duplicate canton-year key ${canton} ${year.value}`,
      });
      return;
    }
    seenKeys.set(key, record.line);
    rows.push(row);
  });

  return { rows, issues };
};

export const createCsvSnapshot = (input: {
  readonly rows: readonly JournalismImportRow[];
  readonly draftColumns: readonly string[];
  readonly mapping: CsvColumnMapping;
  readonly sourceLabel: string;
  readonly standDate: string;
  readonly importedAt: string;
  readonly previous?: CsvSnapshot | null;
  readonly units?: { readonly points?: string };
}): CsvSnapshot => {
  const releasedColumns = [input.mapping.year, input.mapping.canton, input.mapping.points];
  return {
    version: 1,
    revision: (input.previous?.revision ?? 0) + 1,
    sourceLabel: input.sourceLabel,
    standDate: input.standDate,
    importedAt: input.importedAt,
    draftColumns: [...input.draftColumns],
    releasedColumns,
    columns: input.draftColumns.map((header) => {
      const role =
        header === input.mapping.year
          ? "year"
          : header === input.mapping.canton
            ? "canton"
            : header === input.mapping.points
              ? "points"
              : "unused";
      return {
        id: header,
        header,
        unit: role === "points" ? (input.units?.points ?? "Ladepunkte") : null,
        role,
      };
    }),
    rows: input.rows.map((row) => ({ ...row })),
  };
};

export const diffCsvSnapshots = (
  previous: CsvSnapshot | null,
  nextRows: readonly JournalismImportRow[],
): CsvSnapshotDiff => {
  if (!previous) {
    return { deleted: [], changed: [], newGaps: [] };
  }
  const next = new Map(nextRows.map((row) => [rowKey(row), row]));
  const deleted = previous.rows.filter((row) => !next.has(rowKey(row)));
  const changed: CsvSnapshotDiff["changed"][number][] = [];
  const newGaps: CsvSnapshotDiff["newGaps"][number][] = [];
  for (const row of previous.rows) {
    const incoming = next.get(rowKey(row));
    if (!incoming) {
      continue;
    }
    if (incoming.points !== row.points) {
      changed.push({
        canton: row.canton,
        year: row.year,
        field: "points",
        from: row.points,
        to: incoming.points,
      });
      if (row.points != null && incoming.points == null) {
        newGaps.push({ canton: row.canton, year: row.year });
      }
    }
  }
  return { deleted, changed, newGaps };
};

export const serializeSnapshotCsv = (snapshot: CsvSnapshot): string =>
  serializeChartDataCsv({
    data: snapshot.rows,
    columns: [
      { key: "year", header: "year", value: (row) => row.year },
      { key: "canton", header: "canton", value: (row) => row.canton },
      { key: "points", header: "points", value: (row) => row.points },
    ],
    neutralizeFormulaInjection: false,
  });

export const previewImportedJournalism = (
  rows: readonly JournalismImportRow[],
  chartSpec: unknown,
) => {
  const parsed = parseChartSpec(chartSpec);
  if (!parsed.ok) {
    return { ok: false as const, issues: parsed.issues };
  }
  const prepared = prepareChartSpecData(rows, parsed.spec);
  const completeness = evaluateChartCompleteness(prepared.rows, {
    periodField: "year",
    valueField: "total",
    validField: "valid",
    expectedField: "expected",
    keyField: "canton",
    expectedKeys: [...JOURNALISM_CANTON_CODES],
    sourceRows: rows,
    sourceIndices: prepared.sourceIndices,
  });
  return { ok: true as const, prepared, completeness };
};
