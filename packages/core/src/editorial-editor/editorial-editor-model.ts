import type { VisualTableRow } from "../editorial/visual-table";
import { evaluateEditorialReadiness } from "../editorial/metadata";
import { defaultEditorialLabels } from "../editorial/labels";
import { parseEditorialSpec } from "../editorial/spec-validate";
import { prepareEditorialSpecData } from "../editorial/spec-prepare";
import { isSafeHttpUrl } from "../editorial/urls";
import type { EditorialSpec } from "../editorial/spec-types";
import type { EditorialStatus } from "../editorial/types";
import type { ChartSpecIssue } from "../spec/types";
import type { CsvSnapshot, JournalismImportRow } from "../csv-import/csv-import";

export const EDITORIAL_EDITOR_CONFIG_VERSION = 1 as const;
export const EDITORIAL_EDITOR_CONFIG_KIND = "kamod-editorial-config" as const;

export const EDITORIAL_EDITOR_FIELD_IDS = [
  "title",
  "subtitle",
  "unit",
  "sourceLabel",
  "sourceHref",
  "dataStand",
  "correction",
  "textAlternative",
] as const;

export type EditorialEditorFieldId = (typeof EDITORIAL_EDITOR_FIELD_IDS)[number];

export interface EditorialEditorFields {
  title: string;
  subtitle: string;
  unit: string;
  sourceLabel: string;
  sourceHref: string;
  dataStand: string;
  correction: string;
  textAlternative: string;
}

export interface EditorialFieldIssue {
  readonly field: EditorialEditorFieldId;
  readonly message: string;
}

export interface EditorialEditorConfig {
  readonly version: 1;
  readonly kind: typeof EDITORIAL_EDITOR_CONFIG_KIND;
  readonly datasetRef: string;
  readonly spec: EditorialSpec;
}

export interface EditorialReview {
  readonly fingerprint: string;
  readonly checkedAt: string;
}

export const DEFAULT_EDITOR_FIELDS: EditorialEditorFields = {
  title: "Wie entwickelt sich die Ladeinfrastruktur?",
  subtitle: "Fiktive Testdaten · drei Kantone",
  unit: "Ladepunkte",
  sourceLabel: "Fiktive Kantonsmeldungen",
  sourceHref: "https://example.com/charging-points",
  dataStand: "2026-12-31",
  correction: "",
  textAlternative: "2026 liegt die Summe bei 160. Für 2025 fehlt eine Meldung.",
};

const CANTON_NAMES: Record<string, string> = {
  ZH: "Zürich",
  BE: "Bern",
  TI: "Tessin",
};

const isObject = (value: unknown): value is Record<string, unknown> => {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const bounded = (value: string, max: number) => value.length <= max;

export const datasetRefForSnapshot = (snapshot: CsvSnapshot): string =>
  `charging-r${snapshot.revision}-${snapshot.standDate}`;

export const editorFingerprint = (fields: EditorialEditorFields, snapshot: CsvSnapshot): string =>
  JSON.stringify({
    fields,
    revision: snapshot.revision,
    standDate: snapshot.standDate,
    rows: snapshot.rows,
  });

export const fieldsFromSpec = (spec: EditorialSpec): EditorialEditorFields => {
  const source = spec.meta.sources?.[0];
  return {
    title: spec.meta.title ?? spec.chart.title ?? "",
    subtitle: spec.meta.subtitle ?? "",
    unit: spec.meta.unit ?? "",
    sourceLabel: source?.label ?? "",
    sourceHref: source?.href ?? "",
    dataStand: spec.meta.dataStand ?? "",
    correction: spec.meta.correction ?? "",
    textAlternative: spec.meta.takeaway ?? spec.chart.description ?? "",
  };
};

export const validateEditorFields = (
  fields: EditorialEditorFields,
): readonly EditorialFieldIssue[] => {
  const issues: EditorialFieldIssue[] = [];
  const requireText = (
    field: EditorialEditorFieldId,
    value: string,
    max: number,
    missing: string,
  ) => {
    if (value.trim() === "") {
      issues.push({ field, message: missing });
      return;
    }
    if (!bounded(value, max)) {
      issues.push({ field, message: `Höchstens ${max} Zeichen.` });
    }
  };
  const optionalText = (field: EditorialEditorFieldId, value: string, max: number) => {
    if (value.trim() !== "" && !bounded(value, max)) {
      issues.push({ field, message: `Höchstens ${max} Zeichen.` });
    }
  };

  requireText("title", fields.title, 256, "Titel fehlt.");
  optionalText("subtitle", fields.subtitle, 256);
  optionalText("unit", fields.unit, 256);
  requireText("sourceLabel", fields.sourceLabel, 256, "Quellenbezeichnung fehlt.");
  if (fields.sourceHref.trim() === "") {
    issues.push({ field: "sourceHref", message: "Quellenadresse fehlt." });
  } else if (!isSafeHttpUrl(fields.sourceHref)) {
    issues.push({
      field: "sourceHref",
      message: "Quellenadresse muss mit http:// oder https:// beginnen.",
    });
  }
  requireText("dataStand", fields.dataStand, 256, "Datenstand fehlt.");
  optionalText("correction", fields.correction, 256);
  requireText("textAlternative", fields.textAlternative, 4096, "Textalternative fehlt.");
  return issues;
};

export const mapSpecIssuesToFields = (
  issues: readonly ChartSpecIssue[],
): readonly EditorialFieldIssue[] => {
  const mapped: EditorialFieldIssue[] = [];
  for (const issue of issues) {
    if (issue.path === "$.meta.title" || issue.path === "$.chart.title") {
      mapped.push({ field: "title", message: issue.message });
    } else if (issue.path === "$.meta.subtitle") {
      mapped.push({ field: "subtitle", message: issue.message });
    } else if (issue.path === "$.meta.unit") {
      mapped.push({ field: "unit", message: issue.message });
    } else if (issue.path.startsWith("$.meta.sources")) {
      mapped.push({
        field: issue.path.endsWith(".href") ? "sourceHref" : "sourceLabel",
        message: issue.message,
      });
    } else if (issue.path === "$.meta.dataStand") {
      mapped.push({ field: "dataStand", message: issue.message });
    } else if (issue.path === "$.meta.correction") {
      mapped.push({ field: "correction", message: issue.message });
    } else if (issue.path === "$.meta.takeaway" || issue.path === "$.chart.description") {
      mapped.push({ field: "textAlternative", message: issue.message });
    }
  }
  return mapped;
};

export const buildEditorialDraft = (
  base: unknown,
  fields: EditorialEditorFields,
  datasetRef: string,
  status: EditorialStatus,
): unknown => {
  if (!isObject(base) || !isObject(base.chart) || !isObject(base.meta)) {
    return base;
  }
  const meta: Record<string, unknown> = { ...base.meta };
  meta.title = fields.title;
  if (fields.subtitle.trim() !== "") {
    meta.subtitle = fields.subtitle;
  } else {
    delete meta.subtitle;
  }
  if (fields.unit.trim() !== "") {
    meta.unit = fields.unit;
  } else {
    delete meta.unit;
  }
  meta.takeaway = fields.textAlternative;
  meta.sources = [{ label: fields.sourceLabel, href: fields.sourceHref }];
  meta.dataStand = fields.dataStand;
  if (fields.correction.trim() !== "") {
    meta.correction = fields.correction;
  } else {
    delete meta.correction;
  }
  meta.status = status;
  return {
    ...base,
    snapshot: datasetRef,
    chart: {
      ...base.chart,
      title: fields.title,
      description: fields.textAlternative,
    },
    meta,
  };
};

export const reviewEditorialDraft = (input: {
  readonly fields: EditorialEditorFields;
  readonly specInput: unknown;
  readonly rows: readonly JournalismImportRow[];
}):
  | { ok: true; spec: EditorialSpec }
  | {
      ok: false;
      fieldIssues: readonly EditorialFieldIssue[];
      specIssues: readonly ChartSpecIssue[];
    } => {
  const fieldIssues = [...validateEditorFields(input.fields)];
  const parsed = parseEditorialSpec(input.specInput);
  if (!parsed.ok) {
    return {
      ok: false,
      fieldIssues: [...fieldIssues, ...mapSpecIssuesToFields(parsed.issues)],
      specIssues: parsed.issues,
    };
  }
  const readiness = evaluateEditorialReadiness(parsed.spec.meta, defaultEditorialLabels);
  if (!readiness.ready) {
    if (!parsed.spec.meta.title?.trim()) {
      fieldIssues.push({ field: "title", message: "Titel fehlt." });
    }
    if (!parsed.spec.meta.dataStand?.trim()) {
      fieldIssues.push({ field: "dataStand", message: "Datenstand fehlt." });
    }
    if (!parsed.spec.meta.sources?.length) {
      fieldIssues.push({ field: "sourceLabel", message: "Quellenbezeichnung fehlt." });
    }
  }
  if (fieldIssues.length > 0) {
    return { ok: false, fieldIssues, specIssues: [] };
  }
  try {
    prepareEditorialSpecData(input.rows, parsed.spec);
  } catch (cause) {
    return {
      ok: false,
      fieldIssues,
      specIssues: [
        {
          path: "$",
          message: cause instanceof Error ? cause.message : "Editorial preparation failed",
        },
      ],
    };
  }
  return { ok: true, spec: parsed.spec };
};

export const rankingFromSnapshot = (
  rows: readonly JournalismImportRow[],
  year = 2026,
): VisualTableRow[] => {
  const cantons = [...new Set(rows.map((row) => row.canton))];
  return cantons.map((canton) => {
    const current = rows.find((row) => row.canton === canton && row.year === year);
    return {
      key: canton,
      name: CANTON_NAMES[canton] ?? canton,
      value: current?.points ?? null,
      series: [2024, 2025, 2026].map((item) => {
        const source = rows.find((row) => row.canton === canton && row.year === item);
        return source?.points ?? null;
      }),
      missingLabel: "fehlende Meldung",
    };
  });
};

export const serializeEditorialConfig = (config: EditorialEditorConfig): string =>
  `${JSON.stringify(config, null, 2)}\n`;

export const serializeReleasedSnapshot = (snapshot: CsvSnapshot): string =>
  `${JSON.stringify(snapshot, null, 2)}\n`;

export const parseEditorialConfig = (
  input: unknown,
): { ok: true; config: EditorialEditorConfig } | { ok: false; message: string } => {
  if (!isObject(input)) {
    return { ok: false, message: "Konfiguration muss ein Objekt sein." };
  }
  if (input.version !== EDITORIAL_EDITOR_CONFIG_VERSION) {
    return { ok: false, message: "Erwartet Konfigurationsversion 1." };
  }
  if (input.kind !== EDITORIAL_EDITOR_CONFIG_KIND) {
    return { ok: false, message: "Erwartet kamod-editorial-config." };
  }
  if (typeof input.datasetRef !== "string" || input.datasetRef.trim() === "") {
    return { ok: false, message: "Datensatzreferenz fehlt." };
  }
  const parsed = parseEditorialSpec(input.spec);
  if (!parsed.ok) {
    return {
      ok: false,
      message: parsed.issues.map((issue) => `${issue.path}: ${issue.message}`).join("; "),
    };
  }
  return {
    ok: true,
    config: {
      version: 1,
      kind: EDITORIAL_EDITOR_CONFIG_KIND,
      datasetRef: input.datasetRef,
      spec: parsed.spec,
    },
  };
};

const isImportRow = (value: unknown): value is JournalismImportRow =>
  isObject(value) &&
  typeof value.year === "number" &&
  Number.isFinite(value.year) &&
  typeof value.canton === "string" &&
  (value.points === null || (typeof value.points === "number" && Number.isFinite(value.points)));

export const parseReleasedSnapshot = (
  input: unknown,
): { ok: true; snapshot: CsvSnapshot } | { ok: false; message: string } => {
  if (!isObject(input)) {
    return { ok: false, message: "Snapshot muss ein Objekt sein." };
  }
  if (input.version !== 1) {
    return { ok: false, message: "Erwartet Snapshot-Version 1." };
  }
  if (typeof input.revision !== "number" || !Number.isFinite(input.revision)) {
    return { ok: false, message: "Snapshot-Revision fehlt." };
  }
  if (typeof input.sourceLabel !== "string" || typeof input.standDate !== "string") {
    return { ok: false, message: "Snapshot braucht Quelle und Stichtag." };
  }
  if (typeof input.importedAt !== "string") {
    return { ok: false, message: "Importzeit fehlt." };
  }
  if (!Array.isArray(input.rows) || !input.rows.every(isImportRow)) {
    return { ok: false, message: "Snapshot-Zeilen sind ungültig." };
  }
  if (
    !Array.isArray(input.draftColumns) ||
    !input.draftColumns.every((item) => typeof item === "string")
  ) {
    return { ok: false, message: "Entwurfsspalten fehlen." };
  }
  if (
    !Array.isArray(input.releasedColumns) ||
    !input.releasedColumns.every((item) => typeof item === "string")
  ) {
    return { ok: false, message: "Freigegebene Spalten fehlen." };
  }
  if (!Array.isArray(input.columns)) {
    return { ok: false, message: "Snapshot-Spalten fehlen." };
  }
  return {
    ok: true,
    snapshot: {
      version: 1,
      revision: input.revision,
      sourceLabel: input.sourceLabel,
      standDate: input.standDate,
      importedAt: input.importedAt,
      columns: input.columns as CsvSnapshot["columns"],
      draftColumns: input.draftColumns,
      releasedColumns: input.releasedColumns,
      rows: input.rows.map((row) => ({ ...row })),
    },
  };
};

export const reopenEditorialBundle = (
  configInput: unknown,
  snapshotInput: unknown,
):
  | {
      ok: true;
      config: EditorialEditorConfig;
      snapshot: CsvSnapshot;
      fields: EditorialEditorFields;
    }
  | { ok: false; message: string } => {
  const config = parseEditorialConfig(configInput);
  if (!config.ok) {
    return config;
  }
  const snapshot = parseReleasedSnapshot(snapshotInput);
  if (!snapshot.ok) {
    return snapshot;
  }
  const expected = datasetRefForSnapshot(snapshot.snapshot);
  if (config.config.datasetRef !== expected) {
    return {
      ok: false,
      message: `Datensatzreferenz ${config.config.datasetRef} passt nicht zu ${expected}.`,
    };
  }
  if (config.config.spec.snapshot != null && config.config.spec.snapshot !== expected) {
    return {
      ok: false,
      message: "EditorialSpec-Snapshot weicht von der Datensatzreferenz ab.",
    };
  }
  return {
    ok: true,
    config: config.config,
    snapshot: snapshot.snapshot,
    fields: fieldsFromSpec(config.config.spec),
  };
};

export const parseJsonText = (
  text: string,
): { ok: true; value: unknown } | { ok: false; message: string } => {
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, message: "JSON konnte nicht gelesen werden." };
  }
};
