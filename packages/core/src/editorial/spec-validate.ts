import type { ChartSpecIssue } from "../spec/types";
import { parseChartSpec } from "../spec/validate";
import { isSafeHttpUrl } from "./urls";
import type { EditorialSpec, EditorialSpecResult } from "./spec-types";

export const EDITORIAL_SPEC_VERSION = 1 as const;

const isObject = (value: unknown): value is Record<string, unknown> => {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const own = (object: Record<string, unknown>, key: string) => Object.hasOwn(object, key);

const text = (value: unknown, max: number): value is string =>
  typeof value === "string" && value.length <= max && value.trim().length > 0;

const fieldName = (value: unknown): value is string =>
  text(value, 256) && !["__proto__", "constructor", "prototype"].includes(value);

const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const allowedRoot = [
  "version",
  "chart",
  "meta",
  "snapshot",
  "format",
  "completeness",
  "endLabels",
  "callouts",
] as const;

export const parseEditorialSpec = (input: unknown): EditorialSpecResult => {
  const issues: ChartSpecIssue[] = [];
  const issue = (path: string, message: string) => {
    issues.push({ path, message });
  };
  const object = (
    value: unknown,
    path: string,
    allowed: readonly string[],
  ): Record<string, unknown> | null => {
    if (!isObject(value)) {
      issue(path, "Expected an object");
      return null;
    }
    for (const key of Object.keys(value)) {
      if (!allowed.includes(key)) {
        issue(`${path}.${key}`, "Unsupported field");
      }
    }
    return value;
  };

  const root = object(input, "$", allowedRoot);
  if (!root) {
    return { ok: false, issues };
  }
  if (root.version !== EDITORIAL_SPEC_VERSION) {
    issue("$.version", "Expected editorial spec version 1");
  }

  const chartResult = parseChartSpec(root.chart);
  if (!chartResult.ok) {
    for (const item of chartResult.issues) {
      issues.push({
        path: item.path === "$" ? "$.chart" : `$.chart${item.path.slice(1)}`,
        message: item.message,
      });
    }
  }

  const meta = object(root.meta, "$.meta", [
    "title",
    "subtitle",
    "unit",
    "takeaway",
    "sources",
    "dataStand",
    "credit",
    "methodology",
    "correction",
    "filterNote",
    "status",
  ]);
  if (meta) {
    for (const key of [
      "title",
      "subtitle",
      "unit",
      "takeaway",
      "dataStand",
      "credit",
      "methodology",
      "correction",
      "filterNote",
    ]) {
      if (
        own(meta, key) &&
        !text(meta[key], key === "methodology" || key === "takeaway" ? 4096 : 256)
      ) {
        issue(`$.meta.${key}`, "Expected a bounded non-empty string");
      }
    }
    if (own(meta, "status") && meta.status !== "draft" && meta.status !== "publication") {
      issue("$.meta.status", "Expected draft or publication");
    }
    if (own(meta, "sources")) {
      if (!Array.isArray(meta.sources) || meta.sources.length > 8) {
        issue("$.meta.sources", "Expected at most 8 sources");
      } else {
        meta.sources.forEach((source, index) => {
          const item = object(source, `$.meta.sources[${index}]`, ["label", "href"]);
          if (!item) {
            return;
          }
          if (!text(item.label, 256)) {
            issue(`$.meta.sources[${index}].label`, "Expected a bounded source label");
          }
          if (typeof item.href !== "string" || !isSafeHttpUrl(item.href)) {
            issue(`$.meta.sources[${index}].href`, "Expected an http or https URL");
          }
        });
      }
    }
  }

  if (own(root, "snapshot") && !text(root.snapshot, 128)) {
    issue("$.snapshot", "Expected a snapshot id of at most 128 characters");
  }

  if (own(root, "format")) {
    const format = object(root.format, "$.format", ["locale", "timeZone", "x", "y"]);
    if (format) {
      if (own(format, "locale") && !text(format.locale, 32)) {
        issue("$.format.locale", "Expected a locale string");
      }
      if (own(format, "timeZone") && !text(format.timeZone, 64)) {
        issue("$.format.timeZone", "Expected a time zone string");
      }
      for (const axis of ["x", "y"] as const) {
        if (!own(format, axis)) {
          continue;
        }
        const axisObject = object(format[axis], `$.format.${axis}`, ["kind", "unit"]);
        if (!axisObject) {
          continue;
        }
        if (
          own(axisObject, "kind") &&
          !["auto", "number", "year", "date"].includes(String(axisObject.kind))
        ) {
          issue(`$.format.${axis}.kind`, "Expected auto, number, year or date");
        }
        if (own(axisObject, "unit") && !text(axisObject.unit, 32)) {
          issue(`$.format.${axis}.unit`, "Expected a short unit string");
        }
      }
    }
  }

  if (own(root, "completeness")) {
    const completeness = object(root.completeness, "$.completeness", [
      "periodField",
      "valueField",
      "validField",
      "expectedField",
      "keyField",
      "expectedKeys",
    ]);
    if (completeness) {
      for (const key of ["periodField", "valueField", "validField", "expectedField"]) {
        if (!fieldName(completeness[key])) {
          issue(`$.completeness.${key}`, "Expected a field name");
        }
      }
      if (own(completeness, "keyField") && !fieldName(completeness.keyField)) {
        issue("$.completeness.keyField", "Expected a field name");
      }
      if (own(completeness, "expectedKeys")) {
        if (!Array.isArray(completeness.expectedKeys) || completeness.expectedKeys.length > 64) {
          issue("$.completeness.expectedKeys", "Expected at most 64 keys");
        } else if (
          completeness.expectedKeys.some(
            (key) => !(typeof key === "string" && key.length <= 256) && !finite(key),
          )
        ) {
          issue("$.completeness.expectedKeys", "Expected string or finite number keys");
        }
      }
    }
  }

  if (own(root, "endLabels")) {
    if (typeof root.endLabels !== "boolean") {
      const endLabels = object(root.endLabels, "$.endLabels", ["showValue", "stale"]);
      if (endLabels) {
        if (own(endLabels, "showValue") && typeof endLabels.showValue !== "boolean") {
          issue("$.endLabels.showValue", "Expected a boolean");
        }
        if (
          own(endLabels, "stale") &&
          endLabels.stale !== "period" &&
          endLabels.stale !== "hide-value"
        ) {
          issue("$.endLabels.stale", "Expected period or hide-value");
        }
      }
    }
  }

  if (own(root, "callouts")) {
    if (!Array.isArray(root.callouts) || root.callouts.length > 8) {
      issue("$.callouts", "Expected at most 8 callouts");
    } else {
      root.callouts.forEach((callout, index) => {
        const item = object(callout, `$.callouts[${index}]`, [
          "id",
          "x",
          "y",
          "seriesId",
          "title",
          "text",
          "mobileText",
          "preferred",
          "priority",
        ]);
        if (!item) {
          return;
        }
        if (!(typeof item.x === "string" && item.x.length <= 256) && !finite(item.x)) {
          issue(`$.callouts[${index}].x`, "Expected a string or finite number");
        }
        if (own(item, "y") && !finite(item.y)) {
          issue(`$.callouts[${index}].y`, "Expected a finite number");
        }
        if (!text(item.title, 256) || !text(item.text, 4096)) {
          issue(`$.callouts[${index}]`, "Expected bounded title and text");
        }
        if (own(item, "mobileText") && !text(item.mobileText, 4096)) {
          issue(`$.callouts[${index}].mobileText`, "Expected bounded text");
        }
        if (
          own(item, "preferred") &&
          !["top", "bottom", "left", "right"].includes(String(item.preferred))
        ) {
          issue(`$.callouts[${index}].preferred`, "Expected top, bottom, left or right");
        }
        if (own(item, "priority") && !finite(item.priority)) {
          issue(`$.callouts[${index}].priority`, "Expected a finite number");
        }
      });
    }
  }

  if (chartResult.ok) {
    const chartType = chartResult.spec.type;
    if (own(root, "endLabels") && chartType !== "line") {
      issue("$.endLabels", "End labels are only supported on line charts");
    }
    if (own(root, "callouts") && chartType !== "line" && chartType !== "area") {
      issue("$.callouts", "Callouts are only supported on line and area charts");
    }
    if (own(root, "completeness") && !("x" in chartResult.spec)) {
      issue("$.completeness", "Completeness is only supported on cartesian charts");
    }
  }

  if (issues.length > 0 || !chartResult.ok || !meta) {
    return { ok: false, issues };
  }

  return {
    ok: true,
    spec: {
      version: 1,
      chart: chartResult.spec,
      meta: meta as EditorialSpec["meta"],
      snapshot: typeof root.snapshot === "string" ? root.snapshot : undefined,
      format: root.format as EditorialSpec["format"],
      completeness: root.completeness as EditorialSpec["completeness"],
      endLabels: root.endLabels as EditorialSpec["endLabels"],
      callouts: root.callouts as EditorialSpec["callouts"],
    },
  };
};
