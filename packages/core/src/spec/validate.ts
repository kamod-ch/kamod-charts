import { validateChartAggregation } from "../data/aggregate";
import { validateChartTimeBucket, validateChartRollingMetric } from "../data/time-analytics";
import type { ChartSpec, ChartSpecIssue, ChartSpecResult } from "./types";

export const CHART_SPEC_VERSION = 1 as const;
/** Kept deliberately small: no remote paint servers, CSS URLs, or callback expressions. */
export const CHART_SPEC_COLOR_PATTERN =
  "^(?:#[0-9a-fA-F]{3}|#[0-9a-fA-F]{4}|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{8}|var\\(--chart-[1-9][0-9]*\\))$";
const colorPattern = new RegExp(CHART_SPEC_COLOR_PATTERN);

const commonFields = [
  "version",
  "type",
  "dataset",
  "transforms",
  "timeBucket",
  "rolling",
  "aggregate",
  "resultTransforms",
  "title",
  "description",
  "layout",
  "interaction",
  "showLegend",
] as const;
const isObject = (value: unknown): value is Record<string, unknown> => {
  if (value == null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};
const own = (object: Record<string, unknown>, key: string) => Object.hasOwn(object, key);
const nonEmpty = (value: unknown): value is string =>
  typeof value === "string" && value.length <= 256 && value.trim().length > 0;
const validDimension = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 8192;
const validInteger = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const scalar = (value: unknown) =>
  value === null ||
  typeof value === "boolean" ||
  typeof value === "string" ||
  (typeof value === "number" && Number.isFinite(value));
const isColor = (value: unknown) => typeof value === "string" && colorPattern.test(value);

/** Checks untrusted JSON structurally; never executes expressions or looks up remote data. */
export const parseChartSpec = (input: unknown): ChartSpecResult => {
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
    for (const key of Object.keys(value))
      if (!allowed.includes(key)) issue(`${path}.${key}`, "Unsupported field");
    return value;
  };
  const text = (value: unknown, path: string) => {
    if (!nonEmpty(value)) issue(path, "Expected a non-empty string of at most 256 characters");
  };
  const boolean = (value: unknown, path: string) => {
    if (typeof value !== "boolean") issue(path, "Expected a boolean");
  };
  const colors = (value: unknown, path: string) => {
    if (!isColor(value)) issue(path, "Expected a hex color or var(--chart-N)");
  };
  const optional = (
    value: Record<string, unknown>,
    key: string,
    path: string,
    check: (value: unknown, path: string) => void,
  ) => {
    if (own(value, key)) check(value[key], `${path}.${key}`);
  };
  if (!isObject(input))
    return { ok: false, issues: [{ path: "$", message: "Expected a chart spec object" }] };
  const type = input.type;
  const isCartesian = type === "line" || type === "area" || type === "bar" || type === "scatter";
  const isCircular = type === "pie" || type === "donut";
  if (!isCartesian && !isCircular) issue("$.type", "Unsupported chart type");
  object(input, "$", [
    ...commonFields,
    ...(isCartesian ? ["x", "series", "showGrid"] : ["labelField", "valueField", "colors"]),
  ]);
  if (input.version !== CHART_SPEC_VERSION) issue("$.version", "Expected chart spec version 1");
  optional(input, "dataset", "$", text);
  optional(input, "title", "$", text);
  optional(input, "description", "$", (value, path) => {
    if (typeof value !== "string" || value.length > 4096)
      issue(path, "Expected a string of at most 4096 characters");
  });
  optional(input, "showLegend", "$", boolean);
  if (own(input, "layout")) {
    const layout = object(input.layout, "$.layout", [
      "width",
      "height",
      "initialWidth",
      "responsive",
    ]);
    if (layout) {
      for (const key of ["width", "height", "initialWidth"])
        optional(layout, key, "$.layout", (value, path) => {
          if (!validDimension(value)) issue(path, "Expected a dimension in (0, 8192]");
        });
      optional(layout, "responsive", "$.layout", boolean);
    }
  }
  let zoom = false;
  if (own(input, "interaction")) {
    const interaction = object(input.interaction, "$.interaction", ["tooltip", "zoom"]);
    if (interaction) {
      optional(interaction, "tooltip", "$.interaction", boolean);
      optional(interaction, "zoom", "$.interaction", boolean);
      zoom = interaction.zoom === true;
    }
  }
  if (isCartesian) {
    const x = object(input.x, "$.x", ["field", "scale"]);
    if (x) {
      text(x.field, "$.x.field");
      if (!["point", "band", "linear", "time"].includes(x.scale as string))
        issue("$.x.scale", "Expected point, band, linear or time");
      if (type === "bar" && x.scale !== "band")
        issue("$.x.scale", "Bar charts require a band scale");
      if (zoom && (type === "bar" || (x.scale !== "linear" && x.scale !== "time")))
        issue("$.interaction.zoom", "Zoom requires a continuous non-bar X axis");
    }
    if (!Array.isArray(input.series) || input.series.length < 1 || input.series.length > 64)
      issue("$.series", "Expected 1–64 series");
    else {
      const ids = new Set<string>();
      for (const [index, value] of input.series.entries()) {
        const path = `$.series[${index}]`;
        const series = object(value, path, ["id", "field", "label", "color"]);
        if (!series) continue;
        text(series.id, `${path}.id`);
        text(series.field, `${path}.field`);
        optional(series, "label", path, text);
        optional(series, "color", path, colors);
        if (typeof series.id === "string") {
          if (ids.has(series.id)) issue(`${path}.id`, "Duplicate series id");
          ids.add(series.id);
        }
      }
    }
    optional(input, "showGrid", "$", boolean);
  } else if (isCircular) {
    text(input.labelField, "$.labelField");
    text(input.valueField, "$.valueField");
    if (zoom) issue("$.interaction.zoom", "Circular charts do not support X zoom");
    if (own(input, "colors")) {
      if (!Array.isArray(input.colors) || input.colors.length < 1 || input.colors.length > 64)
        issue("$.colors", "Expected 1–64 colors");
      else Array.from(input.colors).forEach((value, index) => colors(value, `$.colors[${index}]`));
    }
  }
  if (own(input, "timeBucket"))
    for (const problem of validateChartTimeBucket(input.timeBucket))
      issue(`$.timeBucket${problem.path.slice(1)}`, problem.message);
  if (own(input, "rolling"))
    for (const problem of validateChartRollingMetric(input.rolling))
      issue(`$.rolling${problem.path.slice(1)}`, problem.message);
  if (own(input, "aggregate"))
    for (const problem of validateChartAggregation(input.aggregate))
      issue(`$.aggregate${problem.path.slice(1)}`, problem.message);
  if (own(input, "resultTransforms") && !own(input, "aggregate"))
    issue("$.resultTransforms", "Result transformations require aggregate");
  for (const key of ["transforms", "resultTransforms"] as const) {
    if (!own(input, key)) continue;
    const transforms = input[key];
    if (!Array.isArray(transforms) || transforms.length > 64)
      issue(`$.${key}`, "Expected at most 64 transformations");
    else
      Array.from(transforms).forEach((value, index) => {
        const path = `$.${key}[${index}]`;
        if (!isObject(value)) {
          issue(path, "Expected a transformation object");
          return;
        }
        switch (value.type) {
          case "filter": {
            const isMissing = value.operator === "is-null" || value.operator === "not-null";
            object(
              value,
              path,
              isMissing ? ["type", "field", "operator"] : ["type", "field", "operator", "value"],
            );
            text(value.field, `${path}.field`);
            if (isMissing) break;
            if (!["eq", "ne", "gt", "gte", "lt", "lte"].includes(value.operator as string))
              issue(`${path}.operator`, "Unsupported filter operator");
            if (!scalar(value.value)) issue(`${path}.value`, "Expected a JSON scalar");
            if (
              ["gt", "gte", "lt", "lte"].includes(value.operator as string) &&
              typeof value.value !== "string" &&
              typeof value.value !== "number"
            )
              issue(`${path}.value`, "Ordered filters require a number or string");
            break;
          }
          case "sort":
            object(value, path, ["type", "field", "direction"]);
            text(value.field, `${path}.field`);
            if (value.direction !== "asc" && value.direction !== "desc")
              issue(`${path}.direction`, "Expected asc or desc");
            break;
          case "limit":
            object(value, path, ["type", "count", "offset"]);
            if (!validInteger(value.count))
              issue(`${path}.count`, "Expected a non-negative safe integer");
            optional(value, "offset", path, (v, p) => {
              if (!validInteger(v)) issue(p, "Expected a non-negative safe integer");
            });
            break;
          default:
            issue(`${path}.type`, "Unsupported transformation");
        }
      });
  }
  if (issues.length === 0 && own(input, "aggregate")) {
    const spec = input as unknown as ChartSpec;
    const fields = new Set([
      ...spec.aggregate!.groupBy,
      ...spec.aggregate!.metrics.map((metric) => metric.as),
    ]);
    const checkField = (field: string, path: string) => {
      if (!fields.has(field))
        issue(path, "Field is not produced by the aggregate or rolling metric");
    };
    spec.resultTransforms?.forEach((transform, index) => {
      if ("field" in transform) checkField(transform.field, `$.resultTransforms[${index}].field`);
    });
    if (spec.rolling) {
      checkField(spec.rolling.field, "$.rolling.field");
      if (spec.rolling.window.type === "time")
        checkField(spec.rolling.window.field, "$.rolling.window.field");
      if (fields.has(spec.rolling.as))
        issue("$.rolling.as", "Output field already produced by aggregate");
      else fields.add(spec.rolling.as);
    }
    if ("x" in spec) {
      checkField(spec.x.field, "$.x.field");
      spec.series.forEach((series, index) => checkField(series.field, `$.series[${index}].field`));
    } else {
      checkField(spec.labelField, "$.labelField");
      checkField(spec.valueField, "$.valueField");
    }
  }
  return issues.length === 0
    ? { ok: true, spec: input as unknown as ChartSpec }
    : { ok: false, issues };
};
