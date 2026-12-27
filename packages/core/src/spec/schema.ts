import { CHART_SPEC_COLOR_PATTERN } from "./validate";

const field = { type: "string", minLength: 1, maxLength: 256, pattern: "\\S" };
const color = { type: "string", pattern: CHART_SPEC_COLOR_PATTERN };
const bool = { type: "boolean" };
const dimension = { type: "number", exclusiveMinimum: 0, maximum: 8192 };
const integer = { type: "integer", minimum: 0, maximum: Number.MAX_SAFE_INTEGER };
const closed = (properties: Record<string, unknown>, required: readonly string[] = []) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});
const transform = {
  oneOf: [
    closed(
      {
        type: { const: "filter" },
        field,
        operator: { enum: ["eq", "ne"] },
        value: { type: ["string", "number", "boolean", "null"] },
      },
      ["type", "field", "operator", "value"],
    ),
    closed(
      {
        type: { const: "filter" },
        field,
        operator: { enum: ["gt", "gte", "lt", "lte"] },
        value: { type: ["string", "number"] },
      },
      ["type", "field", "operator", "value"],
    ),
    closed({ type: { const: "filter" }, field, operator: { enum: ["is-null", "not-null"] } }, [
      "type",
      "field",
      "operator",
    ]),
    closed({ type: { const: "sort" }, field, direction: { enum: ["asc", "desc"] } }, [
      "type",
      "field",
      "direction",
    ]),
    closed({ type: { const: "limit" }, count: integer, offset: integer }, ["type", "count"]),
  ],
};
const outputField = { ...field, not: { enum: ["__proto__", "constructor", "prototype"] } };
const aggregation = closed(
  {
    groupBy: { type: "array", maxItems: 16, uniqueItems: true, items: outputField },
    metrics: {
      type: "array",
      minItems: 1,
      maxItems: 64,
      items: {
        oneOf: [
          closed({ op: { const: "count" }, as: outputField }, ["op", "as"]),
          closed(
            { op: { enum: ["sum", "mean", "min", "max", "count-valid"] }, field, as: outputField },
            ["op", "field", "as"],
          ),
        ],
      },
    },
  },
  ["groupBy", "metrics"],
);
const positive = { type: "integer", minimum: 1, maximum: Number.MAX_SAFE_INTEGER };
const timeBucket = closed(
  {
    field,
    as: outputField,
    intervalMs: positive,
    originMs: { type: "integer", minimum: -8640000000000000, maximum: 8640000000000000 },
    invalid: { enum: ["error", "skip"] },
  },
  ["field", "as", "intervalMs"],
);
const rolling = closed(
  {
    field,
    as: outputField,
    op: { enum: ["sum", "mean", "count-valid"] },
    window: {
      oneOf: [
        closed({ type: { const: "rows" }, size: positive }, ["type", "size"]),
        closed({ type: { const: "time" }, field, durationMs: positive }, [
          "type",
          "field",
          "durationMs",
        ]),
      ],
    },
    minPeriods: positive,
  },
  ["field", "as", "op", "window"],
);
const common = {
  version: { const: 1 },
  dataset: field,
  title: field,
  description: { type: "string", maxLength: 4096 },
  layout: closed({
    width: dimension,
    height: dimension,
    initialWidth: dimension,
    responsive: bool,
  }),
  interaction: closed({ tooltip: bool, zoom: bool }),
  showLegend: bool,
  transforms: { type: "array", maxItems: 64, items: transform },
  timeBucket,
  aggregate: aggregation,
  rolling,
  resultTransforms: { type: "array", maxItems: 64, items: transform },
};
const series = {
  type: "array",
  minItems: 1,
  maxItems: 64,
  items: closed({ id: field, field, label: field, color }, ["id", "field"]),
};
const x = (scales: readonly string[]) =>
  closed({ field, scale: { enum: scales } }, ["field", "scale"]);
const noZoom = closed({ tooltip: bool, zoom: { const: false } });

/** JSON Schema for agent tooling. Runtime validation additionally checks duplicate IDs/output fields and aggregate field references. */
export const CHART_SPEC_JSON_SCHEMA = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  title: "Kamod Chart Spec v1",
  dependentRequired: { resultTransforms: ["aggregate"] },
  oneOf: [
    closed(
      {
        ...common,
        type: { enum: ["line", "area", "scatter"] },
        x: x(["linear", "time"]),
        series,
        showGrid: bool,
      },
      ["version", "type", "x", "series"],
    ),
    closed(
      {
        ...common,
        interaction: noZoom,
        type: { enum: ["line", "area", "scatter"] },
        x: x(["point", "band"]),
        series,
        showGrid: bool,
      },
      ["version", "type", "x", "series"],
    ),
    closed(
      {
        ...common,
        interaction: noZoom,
        type: { const: "bar" },
        x: x(["band"]),
        series,
        showGrid: bool,
      },
      ["version", "type", "x", "series"],
    ),
    closed(
      {
        ...common,
        interaction: noZoom,
        type: { enum: ["pie", "donut"] },
        labelField: field,
        valueField: field,
        colors: { type: "array", minItems: 1, maxItems: 64, items: color },
      },
      ["version", "type", "labelField", "valueField"],
    ),
  ],
};
